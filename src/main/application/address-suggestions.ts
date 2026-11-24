import {
  MAX_SUGGESTION_QUERY_LENGTH,
  MAX_SUGGESTIONS,
  type AddressSuggestion,
} from '../../contracts/suggestions';
import type { BookmarkRepository, HistoryRepository } from './ports';

export type SuggestionSources = {
  history: Pick<HistoryRepository, 'suggest'> | null;
  bookmarks: Pick<BookmarkRepository, 'suggest'> | null;
};

/**
 * Sugestões da barra de endereço (FEAT-021, RF-DAT-04): primeiro os favoritos, depois as
 * páginas mais visitadas, sem repetir endereço. Nada sai do computador: o buscador não é
 * consultado enquanto se digita.
 */
export function suggestAddresses(text: string, sources: SuggestionSources): AddressSuggestion[] {
  const query = text.trim();
  if (!query || query.length > MAX_SUGGESTION_QUERY_LENGTH) return [];
  const suggestions: AddressSuggestion[] = [];
  const seen = new Set<string>();
  const add = (source: AddressSuggestion['source'], items: { url: string; title: string }[]) => {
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
