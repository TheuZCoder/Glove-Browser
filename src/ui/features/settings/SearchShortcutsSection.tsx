import { useState, type SubmitEvent } from 'react';
import {
  BUILT_IN_SEARCH_SHORTCUTS,
  MAX_SEARCH_SHORTCUT_NAME,
  MAX_SEARCH_SHORTCUT_URL,
  type SearchShortcut,
} from '../../../contracts/search-shortcuts';
import { t } from '../../i18n';
import { StatusMessage, useSaveStatus } from './save-status';

const EMPTY = { keyword: '', name: '', url: '' };

/** Os atalhos do Glove (só para ver) e os do usuário, cada um com "Apagar". */
function ShortcutList({
  shortcuts,
  busy,
  onRemove,
}: {
  shortcuts: readonly SearchShortcut[];
  busy: boolean;
  onRemove: (keyword: string) => void;
}) {
  const text = t.settings.searchShortcuts;
  return (
    <ul className="settings-list" aria-labelledby="settings-search-shortcuts">
      {BUILT_IN_SEARCH_SHORTCUTS.map(({ keyword, name }) => (
        <li key={`glove-${keyword}`}>
          <span>
            <kbd>{keyword}</kbd> {name}
          </span>
          <small>{text.builtIn}</small>
        </li>
      ))}
      {shortcuts.map(({ keyword, name }) => (
        <li key={keyword}>
          <span>
            <kbd>{keyword}</kbd> {name}
          </span>
          <button
            type="button"
            aria-label={text.remove(keyword)}
            disabled={busy}
            onClick={() => {
              onRemove(keyword);
            }}
          >
            {text.removeShort}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Atalhos de busca da barra (FEAT-117): os do Glove, só para ver, e os do usuário, que ele cria
 * e apaga. O principal confere cada atalho e grava a lista inteira.
 */
export function SearchShortcutsSection({ shortcuts }: { shortcuts: readonly SearchShortcut[] }) {
  const text = t.settings.searchShortcuts;
  const [draft, setDraft] = useState(EMPTY);
  const saving = useSaveStatus();

  function send(next: SearchShortcut[], doneText: string): Promise<unknown> {
    return saving.track(window.glove.settings.setSearchShortcuts(next), () => doneText);
  }

  async function add(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const saved = await send([...shortcuts, draft], text.saved);
    if (saved !== null) setDraft(EMPTY);
  }

  const field = (key: keyof typeof EMPTY, label: string, maxLength: number, hint: string) => (
    <label className="clear-data-field">
      {label}
      <input
        value={draft[key]}
        maxLength={maxLength}
        placeholder={hint}
        spellCheck={false}
        autoComplete="off"
        required
        onChange={(event) => {
          setDraft({ ...draft, [key]: event.target.value });
          saving.reset();
        }}
      />
    </label>
  );

  return (
    <div className="search-shortcuts">
      <h4 id="settings-search-shortcuts">{text.title}</h4>
      <p className="settings-hint">{text.hint}</p>
      <ShortcutList
        shortcuts={shortcuts}
        busy={saving.isBusy}
        onRemove={(keyword) => {
          void send(
            shortcuts.filter((other) => other.keyword !== keyword),
            text.saved,
          );
        }}
      />
      <form className="clear-data" aria-label={text.addTitle} onSubmit={(event) => void add(event)}>
        {field('keyword', text.keyword, 12, 'dic')}
        {field('name', text.name, MAX_SEARCH_SHORTCUT_NAME, 'Dicio')}
        {field(
          'url',
          text.url,
          MAX_SEARCH_SHORTCUT_URL,
          'https://www.dicio.com.br/pesquisa.php?q=%s',
        )}
        <div className="clear-data-actions">
          <button type="submit" disabled={saving.isBusy}>
            {text.add}
          </button>
        </div>
      </form>
      <StatusMessage status={saving.status} />
    </div>
  );
}
