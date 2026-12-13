import type { LookalikeHost } from './browser-state';

/** Uma página do histórico local (FEAT-019). Só existe neste computador. */
export type HistoryEntry = {
  id: number;
  url: string;
  title: string;
  /** Última visita, em ms desde 1970. */
  visitedAt: number;
  /** Só quando o domínio imita outro (FEAT-100 §5.4); a página mostra o aviso no lugar dele. */
  lookalike?: LookalikeHost;
  /** O site (domínio registrável) da página web, para "Mais deste site" (FEAT-156). */
  site?: string;
};

/**
 * Busca no histórico: texto livre (vazio lista tudo) e, para paginar, só as visitas anteriores
 * a `before` (`null` começa da mais recente). Com `site`, só as páginas desse domínio
 * registrável e dos subdomínios dele (FEAT-156).
 */
export type HistorySearchInput = {
  query: string;
  before: number | null;
  site?: string | null | undefined;
};

/** Uma página de resultados, da visita mais recente para a mais antiga. */
export type HistorySearchResult = { entries: HistoryEntry[]; hasMore: boolean };

/** Um dos sites mais visitados, para a nova guia (FEAT-096). */
export type TopSite = {
  /** O site (domínio registrável), que também é o nome mostrado. */
  site: string;
  /** Onde abrir: a origem da página mais visitada do site. */
  url: string;
};

/** Quantos sites a nova guia mostra, e de quantos dias de histórico. */
export const TOP_SITES_LIMIT = 8;
export const TOP_SITES_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** Quantos resultados cada busca devolve. */
export const HISTORY_PAGE_SIZE = 100;
/** Tamanho máximo do texto buscado no histórico. */
export const MAX_HISTORY_QUERY_LENGTH = 200;
