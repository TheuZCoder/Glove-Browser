import {
  MAX_SUGGESTION_QUERY_LENGTH,
  MAX_SUGGESTIONS,
  MAX_TAB_SUGGESTIONS,
  type AddressSuggestion,
} from '../../contracts/suggestions';
import type { BookmarkRepository, HistoryRepository } from './ports';

/** Uma aba aberta na janela que pergunta (FEAT-088). */
export type OpenTab = { id: number; url: string; title: string };

export type SuggestionSources = {
  history: Pick<HistoryRepository, 'suggest'> | null;
  bookmarks: Pick<BookmarkRepository, 'suggest'> | null;
  /** As outras abas com página desta janela; nunca as de outra janela. */
  openTabs?: readonly OpenTab[];
};

/** As abas cujo endereço ou título contém o texto, sem caixa. */
function matchingTabs(query: string, tabs: readonly OpenTab[]): AddressSuggestion[] {
  const needle = query.toLocaleLowerCase();
  return tabs
    .filter(
      ({ url, title }) =>
        url.toLocaleLowerCase().includes(needle) || title.toLocaleLowerCase().includes(needle),
    )
    .slice(0, MAX_TAB_SUGGESTIONS)
    .map(({ id, url, title }) => ({ url, title, source: 'tab', tabId: id }));
}

/**
 * Sugestões da barra de endereço (FEAT-021, RF-DAT-04): primeiro as abas já abertas com aquele
 * site (FEAT-088), depois os favoritos e as páginas mais visitadas, sem repetir endereço. Nada sai do computador: o buscador não é
 * consultado enquanto se digita.
 */
export function suggestAddresses(text: string, sources: SuggestionSources): AddressSuggestion[] {
  const query = text.trim();
  if (!query || query.length > MAX_SUGGESTION_QUERY_LENGTH) return [];
  // Abrir de novo o que já está numa aba custaria outra página na memória.
  const suggestions = matchingTabs(query, sources.openTabs ?? []);
  const seen = new Set(suggestions.map(({ url }) => url));
  const add = (source: 'bookmark' | 'history', items: { url: string; title: string }[]) => {
    for (const { url, title } of items) {
      if (suggestions.length >= MAX_SUGGESTIONS) return;
      if (seen.has(url)) continue;
      seen.add(url);
      suggestions.push({ url, title, source });
    }
  };
  add('bookmark', sources.bookmarks?.suggest(query, MAX_SUGGESTIONS) ?? []);
  if (suggestions.length < MAX_SUGGESTIONS) {
    // Pede a mais para compensar os endereços que já vieram dos favoritos.
    add('history', sources.history?.suggest(query, MAX_SUGGESTIONS * 2) ?? []);
  }
  return suggestions;
}
