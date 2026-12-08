import { clipboard, Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';
import {
  linkMenuItems,
  type LinkMenuCommand,
  type LinkMenuContext,
} from '../../domain/page-menu/page-menu';
import { withoutTracking } from '../../domain/tracking-redirects';
import type { PageMenuActions } from './page-menu';

/** O que o menu de um link pede ao navegador, e a área de transferência (trocável no teste). */
export type LinkMenuDeps = Pick<
  PageMenuActions,
  'openInBackground' | 'openInPrivateWindow' | 'openInTorWindow'
> & { writeText: (text: string) => void };

const COMMANDS: Record<LinkMenuCommand, (url: string, deps: LinkMenuDeps) => void> = {
  'open-link-in-background': (url, deps) => {
    deps.openInBackground(url);
  },
  'open-link-in-private-window': (url, deps) => {
    deps.openInPrivateWindow(url);
  },
  'open-link-in-tor-window': (url, deps) => {
    deps.openInTorWindow(url);
  },
  // Como no menu da página: o endereço copiado vai sem `utm_*`, `fbclid` e afins (RF-PRV-09).
  'copy-link': (url, deps) => {
    deps.writeText(withoutTracking(url) ?? url);
  },
};

/** Os itens nativos do menu de `url`, já ligados às ações (FEAT-141). */
export function linkMenuTemplate(
  url: string,
  context: LinkMenuContext,
  deps: LinkMenuDeps,
): MenuItemConstructorOptions[] {
  return linkMenuItems(url, context).map((entry) => ({
    label: entry.label,
    enabled: entry.enabled,
    click: () => {
      COMMANDS[entry.command](url, deps);
    },
  }));
}

/**
 * Mostra o menu nativo de um link das páginas de favoritos e de histórico (FEAT-141). Como o da
 * página, é montado a cada clique e descartado ao fechar.
 */
export function showLinkMenu(
  window: BrowserWindow,
  url: string,
  context: LinkMenuContext,
  actions: Omit<LinkMenuDeps, 'writeText'>,
): void {
  if (window.isDestroyed()) return;
  const template = linkMenuTemplate(url, context, {
    ...actions,
    writeText: (text) => {
      void clipboard.writeText(text);
    },
  });
  if (template.length === 0) return;
  Menu.buildFromTemplate(template).popup({ window });
}
