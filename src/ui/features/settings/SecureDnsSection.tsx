import { useState, type SubmitEvent } from 'react';
import {
  MAX_DOH_TEMPLATE_LENGTH,
  SECURE_DNS_PROVIDER_IDS,
  SECURE_DNS_PROVIDERS,
  type SecureDnsSettings,
} from '../../../contracts/secure-dns';
import { t } from '../../i18n';
import { Choice } from './Choice';
import { RadioGroup } from './RadioGroup';
import { StatusMessage, useSaveStatus } from './save-status';

/**
 * DNS sobre HTTPS (FEAT-040, RF-PRV-12). DNS do sistema, um dos provedores, ou um servidor próprio.
 * Escolher o DNS do sistema ou um provedor vale na hora; o servidor próprio vale ao salvar, e o
 * principal confere o endereço.
 */
export function SecureDnsSection({ secureDns }: { secureDns: SecureDnsSettings }) {
  const text = t.settings.secureDns;
  const [editingCustom, setEditingCustom] = useState(secureDns.mode === 'custom');
  const [template, setTemplate] = useState(secureDns.mode === 'custom' ? secureDns.template : '');
  const saving = useSaveStatus();

  function send(next: SecureDnsSettings): void {
    void saving.track(window.glove.settings.setSecureDns(next), () => text.saved);
  }

  function choose(next: SecureDnsSettings): void {
    setEditingCustom(false);
    send(next);
  }

  const customChecked = editingCustom || secureDns.mode === 'custom';

  return (
    <section aria-labelledby="settings-secure-dns">
      <h3 id="settings-secure-dns">{text.title}</h3>
      <p className="settings-note">{text.intro}</p>
      <RadioGroup labelledBy="settings-secure-dns" layout="cards">
        <Choice
          label={text.system}
          hint={text.systemHint}
          checked={!customChecked && secureDns.mode === 'system'}
          onSelect={() => {
            choose({ mode: 'system' });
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
            saving.reset();
          }}
        />
      </RadioGroup>
      {customChecked && (
        <CustomTemplateForm
          template={template}
          busy={saving.isBusy}
          onChange={(next) => {
            setTemplate(next);
            saving.reset();
          }}
          onSave={() => {
            send({ mode: 'custom', template });
          }}
        />
      )}
      <p className="settings-note">{text.strictNote}</p>
      <StatusMessage status={saving.status} />
    </section>
  );
}

type CustomTemplateFormProps = {
  template: string;
  busy: boolean;
  onChange: (template: string) => void;
  onSave: () => void;
};

/** O endereço do servidor próprio, que só vale ao salvar. */
function CustomTemplateForm({ template, busy, onChange, onSave }: CustomTemplateFormProps) {
  const text = t.settings.secureDns;

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSave();
  }

  return (
    <form className="clear-data" onSubmit={submit}>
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
            onChange(event.target.value);
          }}
        />
      </label>
      <div className="clear-data-actions">
        <button type="submit" disabled={busy}>
          {text.save}
        </button>
      </div>
    </form>
  );
}
