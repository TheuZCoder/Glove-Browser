import { AppWindow, History, Search, Star } from 'lucide-react';
import type { AddressSuggestion } from '../../../contracts/suggestions';
import { t } from '../../i18n';
import { LookalikeWarning } from '../../shared/LookalikeWarning';

type SuggestionListProps = {
  id: string;
  suggestions: readonly AddressSuggestion[];
  highlighted: number;
  onChoose: (suggestion: AddressSuggestion) => void;
};

function SourceIcon({ source }: { source: AddressSuggestion['source'] }) {
  if (source === 'tab') return <AppWindow size={14} aria-hidden="true" />;
  if (source === 'shortcut') return <Search size={14} aria-hidden="true" />;
  if (source === 'bookmark') return <Star size={14} aria-label={t.addressBar.fromBookmarks} />;
  return <History size={14} aria-label={t.addressBar.fromHistory} />;
}

/** À direita do título: o aviso de disfarce (FEAT-100), "ir para a aba" ou o endereço. */
function SuggestionDetail({ suggestion }: { suggestion: AddressSuggestion }) {
  const lookalike = suggestion.source === 'shortcut' ? undefined : suggestion.lookalike;
  // O aviso vem antes de tudo: o endereço em Punycode não diz nada a quem lê.
  if (lookalike) return <LookalikeWarning lookalike={lookalike} />;
  if (suggestion.source === 'tab') {
    return <span className="address-suggestion-tab">{t.addressBar.switchToTab}</span>;
  }
  return <span className="address-suggestion-url">{suggestion.url}</span>;
}

/** As sugestões da barra de endereço (FEAT-021), ligadas ao campo por `aria-activedescendant`. */
export function SuggestionList({ id, suggestions, highlighted, onChoose }: SuggestionListProps) {
  return (
    <ul
      className="address-suggestions"
      id={id}
      role="listbox"
      aria-label={t.addressBar.suggestions}
    >
      {suggestions.map((suggestion, index) => (
        <li
          key={suggestion.url}
          id={`${id}-${String(index)}`}
          role="option"
          aria-selected={index === highlighted}
          className={index === highlighted ? 'highlighted' : undefined}
          // Não tira o foco do campo antes do clique valer.
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => {
            onChoose(suggestion);
          }}
        >
          <SourceIcon source={suggestion.source} />
          <span className="address-suggestion-title">
            {suggestion.source === 'shortcut'
              ? t.addressBar.searchIn(suggestion.title, suggestion.name)
              : suggestion.title || suggestion.url}
          </span>
          <SuggestionDetail suggestion={suggestion} />
        </li>
      ))}
    </ul>
  );
}
