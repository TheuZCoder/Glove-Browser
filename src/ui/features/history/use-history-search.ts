import { useCallback, useEffect, useRef, useState } from 'react';
import type { HistoryEntry } from '../../../contracts/history';
import type { useGloveCall } from '../../shared/use-command';

/** Espera depois da última tecla antes de buscar, para não buscar a cada letra. */
const SEARCH_DELAY_MS = 150;

/** O que a lista responde: o texto buscado e, com "Mais deste site" (FEAT-156), o site. */
export type HistoryFilter = { query: string; site: string | null };

/**
 * O histórico que a página mostra (FEAT-019): busca no principal a cada mudança no texto ou no
 * site, mais páginas sob demanda, e apagar. Os dados não ficam na UI além do que está na tela.
 */
export function useHistorySearch(
  { query, site }: HistoryFilter,
  call: ReturnType<typeof useGloveCall>,
) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  /** A busca a que `entries` responde; durante a espera da busca nova, é a anterior. */
  const [resultsFor, setResultsFor] = useState<string | null>(null);
  const filterKey = `${site ?? ''}\n${query}`;
  /** Só a resposta da busca mais recente vale; as anteriores chegam atrasadas e são ignoradas. */
  const latestSearch = useRef(0);

  const search = useCallback(
    async (filter: HistoryFilter, before: number | null) => {
      const id = ++latestSearch.current;
      const result = await call(window.glove.history.search(filter.query, before, filter.site));
      if (!result || id !== latestSearch.current) return;
      setEntries((current) => (before === null ? result.entries : [...current, ...result.entries]));
      setHasMore(result.hasMore);
      setResultsFor(`${filter.site ?? ''}\n${filter.query}`);
      setLoaded(true);
    },
    [call],
  );

  useEffect(() => {
    const timer = setTimeout(() => void search({ query, site }, null), query ? SEARCH_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
    };
  }, [query, site, search]);

  const lastVisit = entries.at(-1)?.visitedAt ?? null;

  return {
    entries,
    loaded,
    /** A lista já responde ao texto atual (não é a da busca anterior, ainda na espera). */
    isCurrent: resultsFor === filterKey,
    /** Há mais resultados antes do último mostrado. */
    canLoadMore: hasMore && lastVisit !== null,
    loadMore: () => {
      if (lastVisit !== null) void search({ query, site }, lastVisit);
    },
    remove: async (id: number) => {
      if ((await call(window.glove.history.remove(id))) === null) return;
      setEntries((current) => current.filter((entry) => entry.id !== id));
    },
    clear: async () => {
      if ((await call(window.glove.history.clear())) === null) return;
      latestSearch.current++;
      setEntries([]);
      setHasMore(false);
    },
    /**
     * Apaga o histórico de um site pelo mesmo caminho do "Limpar dados" (FEAT-023): páginas,
     * "Quem te segue", diário de permissões e abas fechadas dele. Devolve se deu certo.
     */
    clearSite: async (siteToClear: string) => {
      const input = { period: 'all', site: siteToClear, history: true } as const;
      const cleared = await call(
        window.glove.browsingData.clear({
          ...input,
          siteData: false,
          cache: false,
          permissions: false,
        }),
      );
      return cleared !== null;
    },
  };
}
