import { Search } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { t } from '../../i18n';

type SettingsSearchProps = {
  query: string;
  /** Quantas seções a busca achou; anunciado ao leitor de tela enquanto há texto. */
  found: number;
  onChange: (query: string) => void;
};

/**
 * Busca nas configurações (FEAT-081). Esc com texto limpa a busca sem fechar a página; com a
 * busca vazia, o Esc segue para `useEscape` e fecha, como antes.
 */
export function SettingsSearch({ query, found, onChange }: SettingsSearchProps) {
  const text = t.settings;
  const clearOnEscape = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' || query === '') return;
    event.preventDefault();
    event.stopPropagation();
    onChange('');
  };
  return (
    <div className="settings-search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        aria-label={text.searchLabel}
        placeholder={text.searchPlaceholder}
        value={query}
        autoFocus
        spellCheck={false}
        onKeyDown={clearOnEscape}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      <span role="status" className="visually-hidden">
        {query.trim() === '' ? '' : text.searchResult(found)}
      </span>
    </div>
  );
}
