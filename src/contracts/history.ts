/** Uma página do histórico local (FEAT-019). Só existe neste computador. */
export type HistoryEntry = {
  id: number;
  url: string;
  title: string;
  /** Última visita, em ms desde 1970. */
  visitedAt: number;
};

/**
 * Busca no histórico: texto livre (vazio lista tudo) e, para paginar, só as visitas anteriores
 * a `before` (`null` começa da mais recente).
 */
export type HistorySearchInput = { query: string; before: number | null };

/** Uma página de resultados, da visita mais recente para a mais antiga. */
export type HistorySearchResult = { entries: HistoryEntry[]; hasMore: boolean };

/** Quantos resultados cada busca devolve. */
export const HISTORY_PAGE_SIZE = 100;
/** Tamanho máximo do texto buscado no histórico. */
export const MAX_HISTORY_QUERY_LENGTH = 200;
