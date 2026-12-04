import { Menu } from 'electron';
import type { TabManager } from '../application/tab-manager';
import { tabMenuEntries, tabsToClose, type TabMenuCommand } from '../domain/tab-menu/tab-menu';
import type { SplitState } from '../application/tab-split';
import type { BrowserRuntime } from './runtime';

const splitIdsOf = (split: SplitState | null) => (split ? [split.leftId, split.rightId] : []);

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
  | 'splitView'
>;

function closeAll(tabs: TabCommands, ids: readonly number[]): void {
  for (const id of ids) tabs.close(id);
}

function duplicate(tabs: TabCommands, id: number): void {
  // No limite de abas, nada abre: o usuário vê que não veio outra.
  try {
    tabs.duplicate(id);
  } catch {
    /* limite de abas */
  }
}

const COMMANDS: Record<TabMenuCommand, (tabs: TabCommands, id: number) => void> = {
  reload: (tabs, id) => {
    tabs.reload(false, id);
  },
  duplicate,
  'toggle-pin': (tabs, id) => {
    tabs.togglePin(id);
  },
  'toggle-mute': (tabs, id) => {
    tabs.toggleMute(id);
  },
  suspend: (tabs, id) => {
    void tabs.suspendTab(id);
  },
  split: (tabs, id) => {
    tabs.splitView.splitWith(id);
  },
  unsplit: (tabs) => {
    tabs.splitView.unsplit();
  },
  close: (tabs, id) => {
    tabs.close(id);
  },
  'close-others': (tabs, id) => {
    closeAll(tabs, tabsToClose(tabs.snapshot(), id, 'others'));
  },
  'close-to-right': (tabs, id) => {
    closeAll(tabs, tabsToClose(tabs.snapshot(), id, 'right'));
  },
  'reopen-closed': (tabs) => {
    tabs.reopenClosed();
  },
};

/** Executa o item escolhido no menu da aba `id` (FEAT-090). */
export function runTabMenuCommand(tabs: TabCommands, id: number, command: TabMenuCommand): void {
  COMMANDS[command](tabs, id);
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
    splitIds: splitIdsOf(tabs.splitView.state),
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
