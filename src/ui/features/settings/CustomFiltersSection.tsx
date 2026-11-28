import { useEffect, useState, type SubmitEvent } from 'react';
import {
  MAX_CUSTOM_LISTS,
  MAX_CUSTOM_RULES_LENGTH,
  MAX_LIST_URL_LENGTH,
  type CustomFilters,
} from '../../../contracts/custom-filters';
import { t } from '../../i18n';
import { TextField } from './fields';
import { StatusMessage, useSaveStatus } from './save-status';

type FiltersSaved = (filters: CustomFilters) => void;

/** As regras escritas pelo usuário, gravadas ao salvar. */
function RulesForm({
  rules,
  ready,
  onRulesChange,
  onSaved,
}: {
  rules: string;
  /** As regras salvas já chegaram do principal. */
  ready: boolean;
  onRulesChange: (rules: string) => void;
  onSaved: FiltersSaved;
}) {
  const text = t.settings.customFilters;
  const saving = useSaveStatus();

  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    void saving
      .track(window.glove.customFilters.setRules(rules), (saved) => text.saved(saved.ruleCount))
      .then((saved) => {
        if (saved) onSaved(saved);
      });
  }

  return (
    <form className="clear-data" onSubmit={save}>
      <label className="clear-data-field custom-rules-field">
        <small>{text.rulesHint}</small>
        <textarea
          aria-labelledby="settings-custom-rules"
          value={rules}
          rows={6}
          maxLength={MAX_CUSTOM_RULES_LENGTH}
          spellCheck={false}
          autoComplete="off"
          placeholder={text.rulesPlaceholder}
          onChange={(event) => {
            onRulesChange(event.target.value);
            saving.reset();
          }}
        />
      </label>
      <div className="clear-data-actions">
        <button type="submit" disabled={!ready || saving.isBusy}>
          {text.saveRules}
        </button>
        <StatusMessage status={saving.status} />
      </div>
    </form>
  );
}

/** As listas assinadas, cada uma com quando atualizou e o botão de remover. */
function CustomLists({ lists, onSaved }: { lists: CustomFilters['lists']; onSaved: FiltersSaved }) {
  const text = t.settings.customFilters;

  function remove(url: string): void {
    void window.glove.customFilters.removeList(url).then((result) => {
      if (result.ok) onSaved(result.value);
    });
  }

  if (lists.length === 0) return <p className="settings-empty">{text.noLists}</p>;
  return (
    <ul className="settings-list" aria-labelledby="settings-custom-lists">
      {lists.map((list) => (
        <li key={list.url}>
          <span>
            {list.url}
            <small className={list.updateFailed ? 'settings-warning' : ''}>
              {text.listInfo(list.ruleCount, list.updatedAt, list.updateFailed)}
            </small>
          </span>
          <button
            type="button"
            aria-label={text.removeList(list.url)}
            onClick={() => {
              remove(list.url);
            }}
          >
            {text.removeShort}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Assinar uma lista nova pelo endereço; o principal baixa e confere. */
function AddListForm({ ready, onSaved }: { ready: boolean; onSaved: FiltersSaved }) {
  const text = t.settings.customFilters;
  const [listUrl, setListUrl] = useState('');
  const saving = useSaveStatus();

  function add(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!listUrl.trim()) return;
    void saving
      .track(window.glove.customFilters.addList(listUrl), () => null)
      .then((saved) => {
        if (!saved) return;
        onSaved(saved);
        setListUrl('');
      });
  }

  return (
    <form className="clear-data custom-list-form" onSubmit={add}>
      <TextField
        label={text.listUrl}
        type="url"
        value={listUrl}
        maxLength={MAX_LIST_URL_LENGTH}
        placeholder="https://"
        spellCheck={false}
        autoComplete="off"
        onChange={(next) => {
          setListUrl(next);
          saving.reset();
        }}
      />
      <div className="clear-data-actions">
        <button type="submit" disabled={!ready || saving.isBusy}>
          {saving.isBusy ? text.adding : text.addList}
        </button>
        <StatusMessage status={saving.status} />
      </div>
    </form>
  );
}

/**
 * Regras e listas personalizadas (FEAT-032, RF-ADB-07). O texto das regras só é lido quando as
 * configurações abrem, e não vai no estado publicado a cada mudança.
 */
export function CustomFiltersSection() {
  const text = t.settings.customFilters;
  const [filters, setFilters] = useState<CustomFilters | null>(null);
  const [rules, setRules] = useState('');

  useEffect(() => {
    let current = true;
    void window.glove.customFilters.get().then((result) => {
      if (!current || !result.ok) return;
      setFilters(result.value);
      setRules(result.value.rules);
    });
    return () => {
      current = false;
    };
  }, []);

  const lists = filters?.lists ?? [];
  return (
    <>
      <h4 id="settings-custom-rules">{text.rulesTitle}</h4>
      <RulesForm
        rules={rules}
        ready={filters !== null}
        onRulesChange={setRules}
        onSaved={setFilters}
      />
      <h4 id="settings-custom-lists">{text.listsTitle}</h4>
      <CustomLists lists={lists} onSaved={setFilters} />
      {lists.length < MAX_CUSTOM_LISTS && (
        <AddListForm ready={filters !== null} onSaved={setFilters} />
      )}
    </>
  );
}
