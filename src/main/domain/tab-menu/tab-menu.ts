/**
 * Menu do botão direito numa aba (FEAT-090). Esta regra só decide os itens e quais abas cada
 * "fechar" leva; o adaptador desenha o menu nativo e o `TabManager` executa.
 */

export type TabMenuCommand =
  | 'reload'
  | 'duplicate'
  | 'toggle-pin'
  | 'toggle-mute'
  | 'suspend'
  | 'split'
  | 'unsplit'
  | 'close'
  | 'close-others'
  | 'close-to-right'
  | 'reopen-closed';

export type TabMenuItem = { command: TabMenuCommand; label: string; enabled: boolean };
/** `null` é um separador entre grupos. */
export type TabMenuEntry = TabMenuItem | null;

/** O que o menu precisa saber de cada aba da janela. */
export type TabMenuTab = {
  id: number;
  pinned: boolean;
  muted: boolean;
  isNewTab: boolean;
  isSuspended: boolean;
};

/**
 * As abas que "Fechar outras" ou "Fechar à direita" levam. Fixadas ficam: foram fixadas para
 * não fechar por engano.
 */
export function tabsToClose(
  tabs: readonly TabMenuTab[],
  id: number,
  which: 'others' | 'right',
): number[] {
  const index = tabs.findIndex((tab) => tab.id === id);
  if (index === -1) return [];
  const range = which === 'right' ? tabs.slice(index + 1) : tabs.filter((tab) => tab.id !== id);
  return range.filter((tab) => !tab.pinned).map((tab) => tab.id);
}

function item(command: TabMenuCommand, label: string, enabled = true): TabMenuItem {
  return { command, label, enabled };
}

/** O que o menu sabe da janela além das abas. */
export type TabMenuWindow = {
  canReopenClosed: boolean;
  activeId: number | null;
  /** As duas abas da tela dividida, se houver (FEAT-123). */
  splitIds?: readonly number[];
};

/** Dividir com a aba ativa, ou desfazer se esta aba é uma das metades (FEAT-123). */
function splitItem(id: number, hasPage: boolean, { activeId, splitIds = [] }: TabMenuWindow) {
  if (splitIds.includes(id)) return item('unsplit', 'Desfazer divisão');
  return item('split', 'Dividir com a aba ativa (Ctrl+clique)', hasPage && id !== activeId);
}

/**
 * Os itens do menu da aba `id`; vazio se ela não existe mais. A aba ativa não suspende: acordaria
 * na mesma hora (FEAT-118).
 */
export function tabMenuEntries(
  tabs: readonly TabMenuTab[],
  id: number,
  window: TabMenuWindow,
): TabMenuEntry[] {
  const { canReopenClosed, activeId } = window;
  const tab = tabs.find((candidate) => candidate.id === id);
  if (!tab) return [];
  const hasPage = !tab.isNewTab;
  return [
    item('reload', 'Recarregar', hasPage),
    item('duplicate', 'Duplicar', hasPage),
    item('toggle-pin', tab.pinned ? 'Soltar aba' : 'Fixar aba', hasPage),
    item('toggle-mute', tab.muted ? 'Devolver o som do site' : 'Silenciar site', hasPage),
    item('suspend', 'Suspender (libera a memória)', hasPage && !tab.isSuspended && id !== activeId),
    splitItem(id, hasPage, window),
    null,
    item('close', 'Fechar aba'),
    item('close-others', 'Fechar outras abas', tabsToClose(tabs, id, 'others').length > 0),
    item('close-to-right', 'Fechar abas à direita', tabsToClose(tabs, id, 'right').length > 0),
    null,
    item('reopen-closed', 'Reabrir aba fechada (Ctrl+Shift+T)', canReopenClosed),
  ];
}

/** Quantas abas fechadas a lista do menu mostra; o resto continua no Ctrl+Shift+T (FEAT-147). */
export const RECENTLY_CLOSED_IN_MENU = 10;
const MAX_LABEL_LENGTH = 60;

/** O que a lista precisa de uma aba fechada. */
export type RecentlyClosedTab = { closedId: number; title: string; url: string };
export type RecentlyClosedItem = { closedId: number; label: string };

function hostOf(url: string): string {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
}

/** O título numa linha e curto; sem título, o site, para a pessoa reconhecer a aba. */
export function recentlyClosedLabel({ title, url }: Omit<RecentlyClosedTab, 'closedId'>): string {
  const text = title.replace(/\s+/g, ' ').trim() || hostOf(url);
  // O menu nativo lê `&` como tecla de acesso no Windows: dobrado, aparece como está.
  const short = text.length > MAX_LABEL_LENGTH ? `${text.slice(0, MAX_LABEL_LENGTH - 1)}…` : text;
  return short.replace(/&/g, '&&');
}

/** Os itens da lista "Abas fechadas recentemente", da mais nova para a mais antiga (FEAT-147). */
export function recentlyClosedItems(closed: readonly RecentlyClosedTab[]): RecentlyClosedItem[] {
  return closed
    .slice(0, RECENTLY_CLOSED_IN_MENU)
    .map((tab) => ({ closedId: tab.closedId, label: recentlyClosedLabel(tab) }));
}

/** O que a lista precisa de uma janela fechada: as abas e qual estava na frente (FEAT-148). */
export type RecentlyClosedWindow = {
  closedId: number;
  window: { tabs: readonly Omit<RecentlyClosedTab, 'closedId'>[]; active: number };
};

/** "Janela com 3 abas: <título da aba da frente>", para a pessoa reconhecer a janela. */
export function closedWindowLabel({ tabs, active }: RecentlyClosedWindow['window']): string {
  const count = tabs.length === 1 ? '1 aba' : `${String(tabs.length)} abas`;
  const front = tabs[active] ?? tabs[0];
  return front ? `Janela com ${count}: ${recentlyClosedLabel(front)}` : `Janela com ${count}`;
}

/** As janelas fechadas na lista, da mais nova para a mais antiga (FEAT-148). */
export function recentlyClosedWindowItems(
  closed: readonly RecentlyClosedWindow[],
): RecentlyClosedItem[] {
  return closed.map(({ closedId, window }) => ({ closedId, label: closedWindowLabel(window) }));
}
