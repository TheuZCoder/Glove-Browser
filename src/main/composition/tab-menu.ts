import { Menu } from 'electron';
import type { TabManager } from '../application/tab-manager';
import { tabMenuEntries, tabsToClose, type TabMenuCommand } from '../domain/tab-menu/tab-menu';
import type { BrowserRuntime } from './runtime';

type TabCommands = Pick<
  TabManager,
  'reload' | 'duplicate' | 'togglePin' | 'toggleMute' | 'close' | 'reopenClosed' | 'snapshot'
>;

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
    case 'close':
      tabs.close(id);
      return;
    case 'close-others':
    case 'close-to-right':
      for (const other of tabsToClose(
        tabs.snapshot(),
        id,
        command === 'close-others' ? 'others' : 'right',
      )) {
        tabs.close(other);
      }
      return;
    case 'reopen-closed':
      tabs.reopenClosed();
  }
}

/**
 * Mostra o menu nativo da aba (FEAT-090), pedido pela UI no clique direito. Como o da página,
 * é montado a cada clique e descartado ao fechar.
 */
export function showTabMenu({ window, tabs }: BrowserRuntime, id: number): void {
  if (window.isDestroyed()) return;
  const entries = tabMenuEntries(tabs.snapshot(), id, tabs.canReopenClosed);
  if (entries.length === 0) return;
  const template = entries.map((entry) =>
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
  Menu.buildFromTemplate(template).popup({ window });
}
