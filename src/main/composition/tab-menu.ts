import { Menu } from 'electron';
import type { TabManager } from '../application/tab-manager';
import {
  RECENTLY_CLOSED_IN_MENU,
  recentlyClosedItems,
  tabMenuEntries,
  tabsToClose,
  type TabMenuCommand,
} from '../domain/tab-menu/tab-menu';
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
  | 'recentlyClosed'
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
 * A lista "Abas fechadas recentemente", logo abaixo de "Reabrir aba fechada" (FEAT-147): reabre
 * uma específica, sem trazer de volta as fechadas depois dela. Lida da memória a cada clique.
 */
export function recentlyClosedMenuItem(tabs: TabCommands): Electron.MenuItemConstructorOptions {
  const items = recentlyClosedItems(tabs.recentlyClosed(RECENTLY_CLOSED_IN_MENU));
  const label = 'Abas fechadas recentemente';
  // Submenu vazio é recusado em alguns sistemas: sem aba fechada, o item só fica desligado.
  if (items.length === 0) return { label, enabled: false };
  return {
    label,
    submenu: items.map((item) => ({
      label: item.label,
      click: () => {
        tabs.reopenClosed(item.closedId);
      },
    })),
  };
}

/** Itens da janela no fim do menu da aba: guardar as abas e ver a lista (FEAT-120). */
export type TabMenuExtras = readonly { label: string; enabled: boolean; run: () => void }[];

/**
 * Mostra o menu nativo da aba (FEAT-090), pedido pela UI no clique direito. Como o da página,
 * é montado a cada clique e descartado ao fechar.
 */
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
  template.push(recentlyClosedMenuItem(tabs));
  const extraItems = extras.map(({ label, enabled, run }) => ({ label, enabled, click: run }));
  if (extraItems.length > 0) template.push({ type: 'separator' as const }, ...extraItems);
  Menu.buildFromTemplate(template).popup({ window });
}
