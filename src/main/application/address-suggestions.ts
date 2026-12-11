import {
  MAX_SUGGESTION_QUERY_LENGTH,
  MAX_SUGGESTIONS,
  MAX_TAB_SUGGESTIONS,
  type AddressSuggestion,
} from '../../contracts/suggestions';
import type { SearchShortcut } from '../../contracts/search-shortcuts';
import { completionFor } from '../domain/address-completion';
import { shortcutSearch } from '../domain/search-shortcuts';
import { withLookalikeWarning } from './lookalike-warning';
import type { BookmarkRepository, HistoryRepository } from './ports';

/** Uma aba aberta na janela que pergunta (FEAT-088). */
export type OpenTab = { id: number; url: string; title: string };

export type SuggestionSources = {
  history: Pick<HistoryRepository, 'suggest'> | null;
  bookmarks: Pick<BookmarkRepository, 'suggest'> | null;
  /** As outras abas com página desta janela; nunca as de outra janela. */
  openTabs?: readonly OpenTab[];
  /** Atalhos de busca do usuário (FEAT-117); os do Glove valem sempre. */
  searchShortcuts?: readonly SearchShortcut[];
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

/** Marca o disfarce do domínio (FEAT-100 §5.2); o atalho de busca leva ao buscador, sem regra. */
function markSuggestion(suggestion: AddressSuggestion): AddressSuggestion {
  return suggestion.source === 'shortcut' ? suggestion : withLookalikeWarning(suggestion);
}

/**
 * Sugestões da barra de endereço (FEAT-021, RF-DAT-04): primeiro o atalho de busca (FEAT-117),
 * depois as abas já abertas com aquele
 * site (FEAT-088), depois os favoritos e as páginas mais visitadas, sem repetir endereço. Nada sai do computador: o buscador não é
 * consultado enquanto se digita.
 */
export function suggestAddresses(text: string, sources: SuggestionSources): AddressSuggestion[] {
  const query = text.trim();
  if (!query || query.length > MAX_SUGGESTION_QUERY_LENGTH) return [];
  // O atalho de busca vem primeiro: Enter já faz a busca nele (FEAT-117).
  const shortcut = shortcutSearch(query, sources.searchShortcuts);
  const suggestions: AddressSuggestion[] = shortcut
    ? [
        {
          url: shortcut.url,
          title: shortcut.term,
          source: 'shortcut',
          name: shortcut.shortcut.name,
        },
      ]
    : [];
  // Abrir de novo o que já está numa aba custaria outra página na memória.
  suggestions.push(...matchingTabs(query, sources.openTabs ?? []));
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
  return withInlineCompletion(query, suggestions.map(markSuggestion));
}

/**
 * Marca na primeira sugestão que serve o domínio que completa o texto (FEAT-154). Na ordem da
 * lista: aba aberta, favorito, página mais visitada. Endereço disfarçado (FEAT-100) nunca
 * completa: seria levar a pessoa ao site falso com um Enter.
 */
function withInlineCompletion(
  query: string,
  suggestions: AddressSuggestion[],
): AddressSuggestion[] {
  for (const [index, suggestion] of suggestions.entries()) {
    if (suggestion.source === 'shortcut') return suggestions;
    if (suggestion.lookalike) continue;
    const completion = completionFor(query, suggestion.url);
    if (!completion) continue;
    const marked = suggestions.slice();
    marked[index] = { ...suggestion, completion };
    return marked;
  }
  return suggestions;
}
