import { useState, type SubmitEvent } from 'react';
import {
  MAX_KEEP_SITE_INPUT_LENGTH,
  type ClearOnExitSettings,
} from '../../../contracts/clear-on-exit';
import { t } from '../../i18n';
import { StatusMessage, useSaveStatus } from './save-status';
import { SwitchRow } from './SwitchRow';
import { ForgottenSites } from './ForgottenSites';
import type { ForgetSitesAfter } from '../../../contracts/forgotten-sites';

/**
 * Limpar ao sair (FEAT-046, D-20). Um interruptor e a lista de sites que não são apagados. Cada
 * mudança vale na hora; o principal confere os sites e grava a lista já como sites.
 */
export function ClearOnExitSection({
  clearOnExit,
  forgetSitesAfter,
}: {
  clearOnExit: ClearOnExitSettings;
  forgetSitesAfter: ForgetSitesAfter;
}) {
  const text = t.settings.clearOnExit;
  const [site, setSite] = useState('');
  const saving = useSaveStatus();

  function send(next: ClearOnExitSettings, doneText: string): Promise<unknown> {
    return saving.track(window.glove.settings.setClearOnExit(next), () => doneText);
  }

  async function add(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const keepSites = [...clearOnExit.keepSites, site.trim()];
    const saved = await send({ ...clearOnExit, keepSites }, text.savedList);
    if (saved !== null) setSite('');
  }

  return (
    <section aria-labelledby="settings-clear-on-exit">
      <h3 id="settings-clear-on-exit">{text.title}</h3>
      <SwitchRow
        label={text.enabled}
        hint={<small>{text.enabledHint}</small>}
        checked={clearOnExit.enabled}
        onChange={(enabled) => {
          void send({ ...clearOnExit, enabled }, enabled ? text.savedOn : text.savedOff);
        }}
      />
      <h4>{text.keepTitle}</h4>
      {clearOnExit.keepSites.length === 0 ? (
        <p className="settings-empty">{text.keepEmpty}</p>
      ) : (
        <ul className="settings-list" aria-label={text.keepTitle}>
          {clearOnExit.keepSites.map((kept) => (
            <li key={kept}>
              <span>{kept}</span>
              <button
                type="button"
                aria-label={text.remove(kept)}
                disabled={saving.isBusy}
                onClick={() => {
                  const keepSites = clearOnExit.keepSites.filter((other) => other !== kept);
                  void send({ ...clearOnExit, keepSites }, text.savedList);
                }}
              >
                {text.removeShort}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="clear-data" onSubmit={(event) => void add(event)}>
        <label className="clear-data-field">
          {text.site}
          <input
            value={site}
            maxLength={MAX_KEEP_SITE_INPUT_LENGTH}
            placeholder="exemplo.com"
            spellCheck={false}
            autoComplete="off"
            required
            onChange={(event) => {
              setSite(event.target.value);
              saving.reset();
            }}
          />
        </label>
        <div className="clear-data-actions">
          <button type="submit" disabled={saving.isBusy}>
            {text.add}
          </button>
        </div>
      </form>
      <StatusMessage status={saving.status} />
      <ForgottenSites forgetSitesAfter={forgetSitesAfter} />
    </section>
  );
}
