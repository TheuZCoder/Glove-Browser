import { useState, type SubmitEvent } from 'react';
import type { Result } from '../../../contracts/result';
import {
  MAX_DOH_TEMPLATE_LENGTH,
  SECURE_DNS_PROVIDER_IDS,
  SECURE_DNS_PROVIDERS,
  type SecureDnsSettings,
} from '../../../contracts/secure-dns';
import { t } from '../../i18n';
import { Choice } from './Choice';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; text: string }
  | { kind: 'error'; text: string };

/**
 * DNS sobre HTTPS (FEAT-040, RF-PRV-12). Automático, um dos provedores, ou um servidor próprio.
 * Escolher automático ou um provedor vale na hora; o servidor próprio vale ao salvar, e o
 * principal confere o endereço.
 */
export function SecureDnsSection({ secureDns }: { secureDns: SecureDnsSettings }) {
  const text = t.settings.secureDns;
  const [editingCustom, setEditingCustom] = useState(secureDns.mode === 'custom');
  const [template, setTemplate] = useState(secureDns.mode === 'custom' ? secureDns.template : '');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  function send(next: SecureDnsSettings): void {
    setStatus({ kind: 'busy' });
    void window.glove.settings.setSecureDns(next).then((result: Result<void>) => {
      if (result.ok) setStatus({ kind: 'done', text: text.saved });
      else
        setStatus({
          kind: 'error',
          // A mensagem de entrada inválida diz o que o principal recusou.
          text:
            result.error.code === 'INVALID_INPUT'
              ? result.error.message
              : t.errors[result.error.code],
        });
    });
  }

  function choose(next: SecureDnsSettings): void {
    setEditingCustom(false);
    send(next);
  }

  function saveCustom(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    send({ mode: 'custom', template });
  }

  const customChecked = editingCustom || secureDns.mode === 'custom';

  return (
    <section aria-labelledby="settings-secure-dns">
      <h2 id="settings-secure-dns">{text.title}</h2>
      <p className="settings-note">{text.intro}</p>
      <div role="radiogroup" aria-labelledby="settings-secure-dns" className="settings-options">
        <Choice
          label={text.automatic}
          hint={text.automaticHint}
          checked={!customChecked && secureDns.mode === 'automatic'}
          onSelect={() => {
            choose({ mode: 'automatic' });
          }}
        />
        {SECURE_DNS_PROVIDER_IDS.map((provider) => (
          <Choice
            key={provider}
            label={SECURE_DNS_PROVIDERS[provider].name}
            hint={text.providerHint}
            checked={
              !customChecked && secureDns.mode === 'provider' && secureDns.provider === provider
            }
            onSelect={() => {
              choose({ mode: 'provider', provider });
            }}
          />
        ))}
        <Choice
          label={text.custom}
          hint={text.customHint}
          checked={customChecked}
          onSelect={() => {
            setEditingCustom(true);
            setStatus({ kind: 'idle' });
          }}
        />
      </div>
      {customChecked && (
        <form className="clear-data" onSubmit={saveCustom}>
          <label className="clear-data-field">
            {text.template}
            <input
              value={template}
              maxLength={MAX_DOH_TEMPLATE_LENGTH}
              placeholder="https://dns.exemplo.net/dns-query"
              spellCheck={false}
              autoComplete="off"
              required
              onChange={(event) => {
                setTemplate(event.target.value);
                setStatus({ kind: 'idle' });
              }}
            />
          </label>
          <div className="clear-data-actions">
            <button type="submit" disabled={status.kind === 'busy'}>
              {text.save}
            </button>
          </div>
        </form>
      )}
      <p className="settings-note">{text.strictNote}</p>
      <span role="status" className={status.kind === 'error' ? 'settings-warning' : ''}>
        {status.kind === 'done' || status.kind === 'error' ? status.text : ''}
      </span>
    </section>
  );
}
