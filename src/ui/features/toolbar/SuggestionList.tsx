import { History, Star } from 'lucide-react';
import type { AddressSuggestion } from '../../../contracts/suggestions';
import { t } from '../../i18n';

type SuggestionListProps = {
  id: string;
  suggestions: readonly AddressSuggestion[];
  highlighted: number;
  onChoose: (url: string) => void;
};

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
            onChoose(suggestion.url);
          }}
        >
          {suggestion.source === 'bookmark' ? (
            <Star size={14} aria-label={t.addressBar.fromBookmarks} />
          ) : (
            <History size={14} aria-label={t.addressBar.fromHistory} />
          )}
          <span className="address-suggestion-title">{suggestion.title || suggestion.url}</span>
          <span className="address-suggestion-url">{suggestion.url}</span>
        </li>
      ))}
    </ul>
  );
}
