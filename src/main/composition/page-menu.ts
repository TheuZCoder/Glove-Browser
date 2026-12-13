import type { ContextMenuParams, WebContents } from 'electron';
import { EventChannel } from '../../contracts/channels';
import { openLinkInTor } from '../application/tor-links';
import { FALLBACK_SEARCH_ENGINE, SEARCH_ENGINES } from '../../contracts/settings';
import { searchFor } from '../domain/navigation';
import type { Preferences } from '../domain/preferences';
import { showAddressMenu } from '../infrastructure/electron/field-menu';
import { showHistoryMenu } from '../infrastructure/electron/history-menu';
import { showLinkMenu } from '../infrastructure/electron/link-menu';
import { showPageMenu } from '../infrastructure/electron/page-menu';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import { hideElement, type HideElementDeps } from './hide-element';
import { capturable } from './page-capture';
import { bringToFront, showInUi, type BrowserRuntime } from './runtime';

export type PageMenuSources = {
  preferences: () => Preferences;
  /** Abre uma janela do navegador; o menu só pede a privada ou a Tor, já com o endereço. */
  openWindow: (
    scope: 'private',
    restore: undefined,
    options: { address: string; tor?: boolean },
  ) => void;
  /** As janelas abertas, da mais antiga à mais nova: o link para o Tor vai à mais nova (FEAT-138). */
  runtimes: () => Iterable<BrowserRuntime>;
  logger: { warn: (message: string) => void };
  /** As regras pessoais, para "Esconder este elemento" (FEAT-094). */
  customFilters: HideElementDeps['customFilters'];
};

/**
 * Menu do botão direito das páginas de uma janela (FEAT-085). Abrir em nova aba fica nesta
 * janela (a Tor continua no Tor); só a janela normal oferece a janela privada, e as normal e
 * privada oferecem a janela Tor (FEAT-138).
 */
export function pageMenuOf(
  runtime: () => BrowserRuntime,
  sources: PageMenuSources,
): (page: WebContents, click: ContextMenuParams) => void {
  return (page, click) => {
    const current = runtime();
    const { window, scope, tor } = current;
    const engine = SEARCH_ENGINES[sources.preferences().searchEngine ?? FALLBACK_SEARCH_ENGINE];
    const links = linkActions(current, sources);
    showPageMenu(window, page, click, {
      context: {
        ...linkContext(current),
        searchEngineName: engine.name,
        canHideElements: scope === 'normal' && !tor && /^https?:\/\//i.test(page.getURL()),
        canCapture: capturable(current, page.getURL()),
      },
      actions: {
        ...links,
        search: (text) => {
          links.openInBackground(searchFor(text, engine.searchUrl));
        },
        hideElementAt: (x, y) => {
          void hideElement(window, page, { x, y }, sources);
        },
      },
    });
  };
}

/** O link do menu na janela Tor (FEAT-138); com ela cheia, o usuário vê que nada abriu. */
function openInTor(address: string, sources: PageMenuSources): void {
  try {
    openLinkInTor(address, {
      windows: sources.runtimes,
      openTorWindow: (url) => {
        sources.openWindow('private', undefined, { address: url, tor: true });
      },
      focus: bringToFront,
    });
  } catch {
    sources.logger.warn('Glove: link do menu não abriu na janela Tor: limite de abas atingido.');
  }
}

/** Só a janela normal oferece a janela privada; as normal e privada oferecem a Tor (FEAT-138). */
function linkContext({ scope, tor }: BrowserRuntime) {
  return { offersPrivateWindow: scope === 'normal' && !tor, offersTorWindow: !tor };
}

/** Os destinos de um link, iguais nos menus da página e dos favoritos e do histórico. */
function linkActions({ tabs }: BrowserRuntime, sources: PageMenuSources) {
  return {
    openInBackground: (url: string) => {
      try {
        tabs.openInBackground(url);
      } catch {
        // Limite de abas: o menu não tem onde avisar, e o usuário vê que nada abriu.
        sources.logger.warn('Glove: link do menu não abriu: limite de abas atingido.');
      }
    },
    openInPrivateWindow: (address: string) => {
      sources.openWindow('private', undefined, { address });
    },
    openInTorWindow: (address: string) => {
      openInTor(address, sources);
    },
  };
}

/**
 * "Colar e ir" da barra de endereço (FEAT-144): o mesmo caminho do Enter na barra, com atalhos de
 * busca e HTTPS por padrão. O que a barra recusa (`javascript:` e afins) vira busca, como o
 * rótulo "Colar e pesquisar" prometeu.
 */
function pasteAndGo({ tabs }: BrowserRuntime, text: string, sources: PageMenuSources): void {
  const engine = SEARCH_ENGINES[sources.preferences().searchEngine ?? FALLBACK_SEARCH_ENGINE];
  tabs
    .navigate(text)
    .catch(() => tabs.navigate(searchFor(text, engine.searchUrl)))
    .catch(() => {
      sources.logger.warn('Glove: "Colar e ir" não abriu a página.');
    });
}

/**
 * Os menus pedidos pela UI da janela: o de um favorito ou de uma entrada do histórico (FEAT-141),
 * que abre o link nesta janela, na privada ou na Tor, ou copia o endereço; e o da barra de
 * endereço, com "Colar e ir" (FEAT-144); e a lista de páginas do Voltar e do Avançar (FEAT-158).
 */
export function menuHandlers(
  runtimeOf: (sender: IpcSender) => BrowserRuntime,
  sources: PageMenuSources,
): Pick<IpcHandlers, 'links:show-menu' | 'address:show-menu' | 'tabs:show-history-menu'> {
  return {
    'links:show-menu': (url, sender) => {
      const runtime = runtimeOf(sender);
      showLinkMenu(runtime.window, url, linkContext(runtime), linkActions(runtime, sources));
    },
    'address:show-menu': (field, sender) => {
      const runtime = runtimeOf(sender);
      return showAddressMenu(runtime.window, field, (text) => {
        pasteAndGo(runtime, text, sources);
      });
    },
    'tabs:show-history-menu': (direction, sender) => {
      const runtime = runtimeOf(sender);
      const { tabs } = runtime;
      showHistoryMenu(runtime.window, tabs.activeHistory(), direction, {
        goBy: (offset) => {
          tabs.goBy(offset);
        },
        openHistory: () => {
          showInUi(runtime, EventChannel.openHistory);
        },
      });
    },
  };
}
