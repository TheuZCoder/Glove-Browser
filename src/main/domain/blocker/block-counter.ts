import type { BlockCategory, BlockCount } from '../../../contracts/block-count';

export const EMPTY_BLOCK_COUNT: BlockCount = { ads: 0, trackers: 0 };

/** Soma um bloqueio na categoria. Contadores são imutáveis: sempre devolve um objeto novo. */
export function recordBlock(count: BlockCount, category: BlockCategory): BlockCount {
  return { ...count, [category]: count[category] + 1 };
}

export function totalBlocked(count: BlockCount): number {
  return count.ads + count.trackers;
}

export type DocumentNavigation = { isSameDocument: boolean };

/**
 * Contador depois de uma navegação no documento principal da aba (FEAT-001, CA-02 e CA-03):
 * uma página nova zera; âncoras e `pushState` (mesmo documento) mantêm a contagem.
 */
export function countAfterNavigation(
  count: BlockCount,
  navigation: DocumentNavigation,
): BlockCount {
  return navigation.isSameDocument ? count : EMPTY_BLOCK_COUNT;
}
