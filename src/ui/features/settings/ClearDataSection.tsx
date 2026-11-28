import { useState, type SubmitEvent } from 'react';
import {
  CLEAR_DATA_PERIODS,
  MAX_CLEAR_SITE_LENGTH,
  type ClearDataInput,
  type ClearDataPeriod,
} from '../../../contracts/clear-data';
import { isOneOf } from '../../../contracts/guards';
import { t } from '../../i18n';
import { StatusMessage, useSaveStatus } from './save-status';

type Kind = 'history' | 'siteData' | 'cache' | 'permissions';
const KINDS: readonly Kind[] = ['history', 'siteData', 'cache', 'permissions'];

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
  const saving = useSaveStatus();
  const nothingChosen = KINDS.every((kind) => !chosen[kind]);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (nothingChosen || saving.isBusy) return;
    const input: ClearDataInput = { period, site: site.trim() || null, ...chosen };
    void saving.track(
      window.glove.browsingData.clear(input),
      () => text.done,
      (error) => t.errors[error.code],
    );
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
              const next = event.target.value;
              if (isOneOf(CLEAR_DATA_PERIODS, next)) setPeriod(next);
              saving.reset();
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
              saving.reset();
            }}
          />
        </label>
        <KindsFieldset
          chosen={chosen}
          onChange={(next) => {
            setChosen(next);
            saving.reset();
          }}
        />
        <small className="clear-data-hint">{text.hint}</small>
        <div className="clear-data-actions">
          <button type="submit" disabled={nothingChosen || saving.isBusy}>
            {saving.isBusy ? text.busy : text.submit}
          </button>
          <StatusMessage status={saving.status} />
        </div>
      </form>
    </section>
  );
}

/** As caixas do que apagar. */
function KindsFieldset({
  chosen,
  onChange,
}: {
  chosen: Record<Kind, boolean>;
  onChange: (next: Record<Kind, boolean>) => void;
}) {
  const text = t.settings.clearData;
  return (
    <fieldset className="clear-data-kinds">
      <legend>{text.what}</legend>
      {KINDS.map((kind) => (
        <label key={kind}>
          <input
            type="checkbox"
            checked={chosen[kind]}
            onChange={(event) => {
              onChange({ ...chosen, [kind]: event.target.checked });
            }}
          />
          {text.kinds[kind]}
        </label>
      ))}
    </fieldset>
  );
}
