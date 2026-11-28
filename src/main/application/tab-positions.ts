/** Contas de posição na lista de abas (RF-NAV-02), sem efeito: o `TabManager` aplica. */

type Positioned = { readonly id: number; readonly pinned?: boolean };

/** Quantas abas fixadas há; elas ficam sempre juntas, à esquerda (FEAT-090). */
export function pinnedCount(tabs: readonly Positioned[]): number {
  return tabs.filter((tab) => tab.pinned === true).length;
}

/** Ctrl+Tab e Ctrl+Shift+Tab: a aba ao lado, dando a volta nas pontas. */
export function neighborId(
  tabs: readonly Positioned[],
  activeId: number | null,
  step: 1 | -1,
): number | null {
  const index = tabs.findIndex((tab) => tab.id === activeId);
  if (index === -1 || tabs.length < 2) return null;
  return tabs[(index + step + tabs.length) % tabs.length]?.id ?? null;
}

/** Ctrl+Shift+PageUp/PageDown: a posição uma casa ao lado, sem dar a volta; `null` na ponta. */
export function stepPosition(
  tabs: readonly Positioned[],
  activeId: number | null,
  step: 1 | -1,
): number | null {
  const index = tabs.findIndex((tab) => tab.id === activeId);
  const to = index + step;
  return index === -1 || to < 0 || to >= tabs.length ? null : to;
}

/**
 * Põe a aba em `toIndex`, presa nas pontas do grupo dela: a fixada não sai das fixadas, e a
 * comum não passa para o meio delas (FEAT-090). Devolve se mudou algo.
 */
export function moveInList(tabs: Positioned[], id: number, toIndex: number): boolean {
  const from = tabs.findIndex((tab) => tab.id === id);
  const tab = tabs[from];
  if (!tab) return false;
  const pinned = pinnedCount(tabs);
  const [first, last] = tab.pinned === true ? [0, pinned - 1] : [pinned, tabs.length - 1];
  const to = Math.max(first, Math.min(toIndex, last));
  if (to === from) return false;
  tabs.splice(from, 1);
  tabs.splice(to, 0, tab);
  return true;
}

/** Ctrl+1 a Ctrl+8 vão à aba daquela posição; Ctrl+9, à última, como nos outros navegadores. */
export function idAtShortcut(tabs: readonly Positioned[], digit: number): number | null {
  const tab = digit === 9 ? tabs.at(-1) : tabs[digit - 1];
  return tab?.id ?? null;
}
