import { Menu } from 'electron';
import type { TabManager } from '../application/tab-manager';
import { tabMenuEntries, tabsToClose, type TabMenuCommand } from '../domain/tab-menu/tab-menu';
import type { BrowserRuntime } from './runtime';

type TabCommands = Pick<
  TabManager,
  | 'reload'
  | 'duplicate'
  | 'togglePin'
  | 'toggleMute'
  | 'suspendTab'
  | 'close'
  | 'reopenClosed'
  | 'snapshot'
>;

function closeAll(tabs: TabCommands, ids: readonly number[]): void {
  for (const id of ids) tabs.close(id);
}

/** Executa o item escolhido no menu da aba `id` (FEAT-090). */
export function runTabMenuCommand(tabs: TabCommands, id: number, command: TabMenuCommand): void {
  switch (command) {
    case 'reload':
      tabs.reload(false, id);
      return;
    case 'duplicate':
      // No limite de abas, nada abre: o usuário vê que não veio outra.
      try {
        tabs.duplicate(id);
      } catch {
        /* limite de abas */
      }
      return;
    case 'toggle-pin':
      tabs.togglePin(id);
      return;
    case 'toggle-mute':
      tabs.toggleMute(id);
      return;
    case 'suspend':
      void tabs.suspendTab(id);
      return;
    case 'close':
      tabs.close(id);
      return;
    case 'close-others':
      closeAll(tabs, tabsToClose(tabs.snapshot(), id, 'others'));
      return;
    case 'close-to-right':
      closeAll(tabs, tabsToClose(tabs.snapshot(), id, 'right'));
      return;
    case 'reopen-closed':
      tabs.reopenClosed();
  }
}

/**
 * Mostra o menu nativo da aba (FEAT-090), pedido pela UI no clique direito. Como o da página,
 * é montado a cada clique e descartado ao fechar.
 */
/** Itens da janela no fim do menu da aba: guardar as abas e ver a lista (FEAT-120). */
export type TabMenuExtras = readonly { label: string; enabled: boolean; run: () => void }[];

export function showTabMenu(
  { window, tabs }: BrowserRuntime,
  id: number,
  extras: TabMenuExtras = [],
): void {
  if (window.isDestroyed()) return;
  const entries = tabMenuEntries(tabs.snapshot(), id, {
    canReopenClosed: tabs.canReopenClosed,
    activeId: tabs.activeId,
  });
  if (entries.length === 0) return;
  const template: Electron.MenuItemConstructorOptions[] = entries.map((entry) =>
    entry === null
      ? { type: 'separator' as const }
      : {
          label: entry.label,
          enabled: entry.enabled,
          click: () => {
            runTabMenuCommand(tabs, id, entry.command);
          },
        },
  );
  const extraItems = extras.map(({ label, enabled, run }) => ({ label, enabled, click: run }));
  if (extraItems.length > 0) template.push({ type: 'separator' as const }, ...extraItems);
  Menu.buildFromTemplate(template).popup({ window });
}
