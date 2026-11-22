import { useState, type SubmitEvent } from 'react';
import {
  CLEAR_DATA_PERIODS,
  MAX_CLEAR_SITE_LENGTH,
  type ClearDataInput,
  type ClearDataPeriod,
} from '../../../contracts/clear-data';
import { t } from '../../i18n';

type Kind = 'history' | 'siteData' | 'cache' | 'permissions';
const KINDS: readonly Kind[] = ['history', 'siteData', 'cache', 'permissions'];

type Status =
  { kind: 'idle' } | { kind: 'busy' } | { kind: 'done' } | { kind: 'error'; text: string };

/** "Limpar dados de navegação" (FEAT-023): o que, de quando e de qual site. */
export function ClearDataSection() {
  const text = t.settings.clearData;
  const [period, setPeriod] = useState<ClearDataPeriod>('hour');
  const [site, setSite] = useState('');
  const [chosen, setChosen] = useState<Record<Kind, boolean>>({
    history: true,
    siteData: true,
    cache: true,
    permissions: false,
  });
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const nothingChosen = KINDS.every((kind) => !chosen[kind]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (nothingChosen || status.kind === 'busy') return;
    const input: ClearDataInput = { period, site: site.trim() || null, ...chosen };
    setStatus({ kind: 'busy' });
    void window.glove.browsingData.clear(input).then((result) => {
      setStatus(
        result.ok ? { kind: 'done' } : { kind: 'error', text: t.errors[result.error.code] },
      );
    });
  }

  return (
    <section aria-labelledby="settings-clear-data">
      <h2 id="settings-clear-data">{text.title}</h2>
      <form className="clear-data" onSubmit={submit}>
        <label className="clear-data-field">
          {text.period}
          <select
            value={period}
            onChange={(event) => {
              setPeriod(event.target.value as ClearDataPeriod);
              setStatus({ kind: 'idle' });
            }}
          >
            {CLEAR_DATA_PERIODS.map((option) => (
              <option key={option} value={option}>
                {text.periods[option]}
              </option>
            ))}
          </select>
        </label>
        <label className="clear-data-field">
          {text.site}
          <input
            value={site}
            maxLength={MAX_CLEAR_SITE_LENGTH}
            placeholder={text.sitePlaceholder}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => {
              setSite(event.target.value);
              setStatus({ kind: 'idle' });
            }}
          />
        </label>
        <fieldset className="clear-data-kinds">
          <legend>{text.what}</legend>
          {KINDS.map((kind) => (
            <label key={kind}>
              <input
                type="checkbox"
                checked={chosen[kind]}
                onChange={(event) => {
                  setChosen({ ...chosen, [kind]: event.target.checked });
                  setStatus({ kind: 'idle' });
                }}
              />
              {text.kinds[kind]}
            </label>
          ))}
        </fieldset>
        <small className="clear-data-hint">{text.hint}</small>
        <div className="clear-data-actions">
          <button type="submit" disabled={nothingChosen || status.kind === 'busy'}>
            {status.kind === 'busy' ? text.busy : text.submit}
          </button>
          <span role="status" className={status.kind === 'error' ? 'settings-warning' : ''}>
            {status.kind === 'done' && text.done}
            {status.kind === 'error' && status.text}
          </span>
        </div>
      </form>
    </section>
  );
}
