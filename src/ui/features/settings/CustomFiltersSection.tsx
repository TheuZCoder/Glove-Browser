import { useEffect, useState, type SubmitEvent } from 'react';
import {
  MAX_CUSTOM_LISTS,
  MAX_CUSTOM_RULES_LENGTH,
  MAX_LIST_URL_LENGTH,
  type CustomFilters,
} from '../../../contracts/custom-filters';
import { t } from '../../i18n';
import { StatusMessage, useSaveStatus } from './save-status';

/**
 * Regras e listas personalizadas (FEAT-032, RF-ADB-07). O texto das regras só é lido quando as
 * configurações abrem, e não vai no estado publicado a cada mudança.
 */
export function CustomFiltersSection() {
  const text = t.settings.customFilters;
  const [filters, setFilters] = useState<CustomFilters | null>(null);
  const [rules, setRules] = useState('');
  const [listUrl, setListUrl] = useState('');
  const rulesSaving = useSaveStatus();
  const listSaving = useSaveStatus();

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

  function saveRules(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    void rulesSaving
      .track(window.glove.customFilters.setRules(rules), (saved) => text.saved(saved.ruleCount))
      .then((saved) => {
        if (saved) setFilters(saved);
      });
  }

  function addList(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!listUrl.trim()) return;
    void listSaving
      .track(window.glove.customFilters.addList(listUrl), () => null)
      .then((saved) => {
        if (!saved) return;
        setFilters(saved);
        setListUrl('');
      });
  }

  function removeList(url: string): void {
    void window.glove.customFilters.removeList(url).then((result) => {
      if (result.ok) setFilters(result.value);
    });
  }

  const lists = filters?.lists ?? [];
  return (
    <>
      <h3 id="settings-custom-rules">{text.rulesTitle}</h3>
      <form className="clear-data" onSubmit={saveRules}>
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
              setRules(event.target.value);
              rulesSaving.reset();
            }}
          />
        </label>
        <div className="clear-data-actions">
          <button type="submit" disabled={filters === null || rulesSaving.isBusy}>
            {text.saveRules}
          </button>
          <StatusMessage status={rulesSaving.status} />
        </div>
      </form>

      <h3 id="settings-custom-lists">{text.listsTitle}</h3>
      {lists.length === 0 ? (
        <p className="settings-empty">{text.noLists}</p>
      ) : (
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
                  removeList(list.url);
                }}
              >
                {text.removeShort}
              </button>
            </li>
          ))}
        </ul>
      )}
      {lists.length < MAX_CUSTOM_LISTS && (
        <form className="clear-data custom-list-form" onSubmit={addList}>
          <label className="clear-data-field">
            {text.listUrl}
            <input
              type="url"
              value={listUrl}
              maxLength={MAX_LIST_URL_LENGTH}
              placeholder="https://"
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => {
                setListUrl(event.target.value);
                listSaving.reset();
              }}
            />
          </label>
          <div className="clear-data-actions">
            <button type="submit" disabled={filters === null || listSaving.isBusy}>
              {listSaving.isBusy ? text.adding : text.addList}
            </button>
            <StatusMessage status={listSaving.status} />
          </div>
        </form>
      )}
    </>
  );
}
