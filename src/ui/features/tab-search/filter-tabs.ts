import type { TabState } from '../../../contracts/browser-state';

/** Texto comparável: minúsculas e sem acento, para "configuracoes" achar "Configurações". */
function comparable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * As abas cujo título ou endereço têm todas as palavras buscadas, na ordem da faixa de abas
 * (FEAT-106). A nova guia não entra: não há o que achar nela. Sem texto, todas as outras.
 */
export function filterTabs<T extends Pick<TabState, 'title' | 'url' | 'isNewTab'>>(
  tabs: readonly T[],
  query: string,
): T[] {
  const words = comparable(query).split(/\s+/).filter(Boolean);
  return tabs.filter((tab) => {
    if (tab.isNewTab) return false;
    const haystack = comparable(`${tab.title} ${tab.url}`);
    return words.every((word) => haystack.includes(word));
  });
}

/** O próximo item escolhido pelas setas, dando a volta nas pontas; `-1` sem itens. */
export function stepSelection(selected: number, step: 1 | -1, count: number): number {
  if (count === 0) return -1;
  if (selected < 0) return step === 1 ? 0 : count - 1;
  return (selected + step + count) % count;
}

/**
 * O item escolhido depois de fechar o escolhido de uma lista com `count` itens (FEAT-130): o
 * que veio para o lugar dele, ou o último se era o fim; `-1` se a lista ficou vazia.
 */
export function selectionAfterRemoval(selected: number, count: number): number {
  return Math.min(selected, count - 2);
}
