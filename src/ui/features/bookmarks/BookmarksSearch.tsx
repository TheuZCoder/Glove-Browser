import { Search } from 'lucide-react';
import { t } from '../../i18n';
import { MAX_BOOKMARK_MATCHES } from './bookmark-tree';
import type { BookmarksModel } from './use-bookmarks';

/**
 * Campo de busca dos favoritos (FEAT-157): procura em todas as pastas de uma vez, pelo nome ou
 * pelo endereço. Esc com texto limpa a busca; sem texto, fecha a página como antes.
 */
export function BookmarksSearchBox({ model }: { model: BookmarksModel }) {
  const text = t.bookmarks;
  return (
    <div className="history-tools">
      <label className="history-search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          aria-label={text.searchLabel}
          placeholder={text.searchPlaceholder}
          value={model.query}
          maxLength={200}
          autoFocus
          onChange={(event) => {
            model.setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || model.query === '') return;
            event.stopPropagation();
            model.setQuery('');
          }}
        />
      </label>
    </div>
  );
}

/**
 * Quantos favoritos a busca achou, para quem vê e para o leitor de tela, e o aviso de nada
 * encontrado, que recebe o foco quando a última linha achada é apagada.
 */
export function BookmarksSearchNote({ model }: { model: BookmarksModel }) {
  const text = t.bookmarks;
  const count = model.matches.length;
  if (!model.isSearching) return null;
  return (
    <>
      <p className="history-note" role="status">
        {text.found(count, count >= MAX_BOOKMARK_MATCHES)}
      </p>
      {model.isLoaded && count === 0 && (
        <p className="settings-empty" tabIndex={-1} data-empty-focus>
          {text.noResults}
        </p>
      )}
    </>
  );
}
