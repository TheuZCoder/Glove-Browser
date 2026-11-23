import { useEffect, useState, type SubmitEvent } from 'react';
import {
  MAX_CUSTOM_LISTS,
  MAX_CUSTOM_RULES_LENGTH,
  MAX_LIST_URL_LENGTH,
  type CustomFilters,
} from '../../../contracts/custom-filters';
import type { Result } from '../../../contracts/result';
import { t } from '../../i18n';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; text: string }
  | { kind: 'error'; text: string };

/**
 * Regras e listas personalizadas (FEAT-032, RF-ADB-07). O texto das regras só é lido quando as
 * configurações abrem, e não vai no estado publicado a cada mudança.
 */
export function CustomFiltersSection() {
  const text = t.settings.customFilters;
  const [filters, setFilters] = useState<CustomFilters | null>(null);
  const [rules, setRules] = useState('');
  const [listUrl, setListUrl] = useState('');
  const [rulesStatus, setRulesStatus] = useState<Status>({ kind: 'idle' });
  const [listStatus, setListStatus] = useState<Status>({ kind: 'idle' });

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

  const errorText = (result: Extract<Result<unknown>, { ok: false }>) =>
    // A mensagem de entrada inválida diz qual regra ou endereço o principal recusou.
    result.error.code === 'INVALID_INPUT' ? result.error.message : t.errors[result.error.code];

  function saveRules(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    setRulesStatus({ kind: 'busy' });
    void window.glove.customFilters.setRules(rules).then((result) => {
      if (result.ok) {
        setFilters(result.value);
        setRulesStatus({ kind: 'done', text: text.saved(result.value.ruleCount) });
      } else setRulesStatus({ kind: 'error', text: errorText(result) });
    });
  }

  function addList(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!listUrl.trim()) return;
    setListStatus({ kind: 'busy' });
    void window.glove.customFilters.addList(listUrl).then((result) => {
      if (result.ok) {
        setFilters(result.value);
        setListUrl('');
        setListStatus({ kind: 'idle' });
      } else setListStatus({ kind: 'error', text: errorText(result) });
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
              setRulesStatus({ kind: 'idle' });
            }}
          />
        </label>
        <div className="clear-data-actions">
          <button type="submit" disabled={filters === null || rulesStatus.kind === 'busy'}>
            {text.saveRules}
          </button>
          <StatusText status={rulesStatus} />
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
                setListStatus({ kind: 'idle' });
              }}
            />
          </label>
          <div className="clear-data-actions">
            <button type="submit" disabled={filters === null || listStatus.kind === 'busy'}>
              {listStatus.kind === 'busy' ? text.adding : text.addList}
            </button>
            <StatusText status={listStatus} />
          </div>
        </form>
      )}
    </>
  );
}

function StatusText({ status }: { status: Status }) {
  return (
    <span role="status" className={status.kind === 'error' ? 'settings-warning' : ''}>
      {status.kind === 'done' || status.kind === 'error' ? status.text : ''}
    </span>
  );
}
