import { useState, type SubmitEvent } from 'react';
import {
  MAX_PROXY_HOST_LENGTH,
  PROXY_KINDS,
  type ProxyKind,
  type ProxySettings,
} from '../../../contracts/proxy';
import { t } from '../../i18n';
import { Checkbox, TextField } from './fields';
import { StatusMessage, useSaveStatus } from './save-status';

const KIND_LABELS: Record<ProxyKind, string> = { socks5: 'SOCKS5', http: 'HTTP' };

/** SOCKS5 ou HTTP. */
function ProxyKindChoice({
  kind,
  onChange,
}: {
  kind: ProxyKind;
  onChange: (kind: ProxyKind) => void;
}) {
  return (
    <fieldset className="clear-data-kinds proxy-kinds">
      <legend>{t.settings.proxy.kind}</legend>
      {PROXY_KINDS.map((option) => (
        <label key={option}>
          <input
            type="radio"
            name="proxy-kind"
            checked={kind === option}
            onChange={() => {
              onChange(option);
            }}
          />
          {KIND_LABELS[option]}
        </label>
      ))}
    </fieldset>
  );
}

type ProxyForm = {
  kind: ProxyKind;
  host: string;
  /** Como digitado; vira número só ao salvar. */
  port: string;
  normalWindows: boolean;
  privateWindows: boolean;
};

function formOf(proxy: ProxySettings): ProxyForm {
  return {
    kind: proxy.server?.kind ?? 'socks5',
    host: proxy.server?.host ?? '',
    port: proxy.server ? String(proxy.server.port) : '',
    normalWindows: proxy.normalWindows,
    privateWindows: proxy.privateWindows,
  };
}

/** Os campos do formulário; cada mudança apaga a mensagem da última gravação. */
function ProxyFields({
  form,
  onChange,
}: {
  form: ProxyForm;
  onChange: (patch: Partial<ProxyForm>) => void;
}) {
  const text = t.settings.proxy;
  return (
    <>
      <ProxyKindChoice
        kind={form.kind}
        onChange={(kind) => {
          onChange({ kind });
        }}
      />
      <TextField
        label={text.host}
        value={form.host}
        maxLength={MAX_PROXY_HOST_LENGTH + 2}
        placeholder="127.0.0.1"
        spellCheck={false}
        autoComplete="off"
        required
        onChange={(host) => {
          onChange({ host });
        }}
      />
      <TextField
        label={text.port}
        value={form.port}
        inputMode="numeric"
        maxLength={5}
        placeholder="1080"
        autoComplete="off"
        required
        onChange={(port) => {
          onChange({ port });
        }}
      />
      <fieldset className="clear-data-kinds">
        <legend>{text.where}</legend>
        <Checkbox
          label={text.normalWindows}
          checked={form.normalWindows}
          onChange={(normalWindows) => {
            onChange({ normalWindows });
          }}
        />
        <Checkbox
          label={text.privateWindows}
          checked={form.privateWindows}
          onChange={(privateWindows) => {
            onChange({ privateWindows });
          }}
        />
      </fieldset>
    </>
  );
}

/**
 * Proteção de IP (FEAT-033, ADR-0006): um proxy SOCKS5 ou HTTP para as janelas normais, as
 * privadas ou as duas. O formulário começa com o que está salvo; o principal confere o endereço.
 */
export function ProxySection({ proxy }: { proxy: ProxySettings }) {
  const text = t.settings.proxy;
  const [form, setForm] = useState(() => formOf(proxy));
  const saving = useSaveStatus();

  function send(next: ProxySettings, doneText: string): void {
    void saving.track(window.glove.settings.setProxy(next), () => doneText);
  }

  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const { kind, host, port, normalWindows, privateWindows } = form;
    const server = { kind, host, port: port.trim() === '' ? 0 : Number(port) };
    send({ server, normalWindows, privateWindows }, text.saved);
  }

  function remove(): void {
    setForm({ ...form, host: '', port: '' });
    const { normalWindows, privateWindows } = form;
    send({ server: null, normalWindows, privateWindows }, text.removed);
  }

  const current = proxy.server
    ? text.current(
        `${KIND_LABELS[proxy.server.kind]} ${proxy.server.host}:${String(proxy.server.port)}`,
      )
    : text.none;

  return (
    <section aria-labelledby="settings-proxy">
      <h2 id="settings-proxy">{text.title}</h2>
      <p className="settings-note">{text.intro}</p>
      <p className="settings-note">{text.limits}</p>
      <p className="settings-note" data-testid="proxy-current">
        {current}
      </p>
      <form className="clear-data" onSubmit={save}>
        <ProxyFields
          form={form}
          onChange={(patch) => {
            setForm({ ...form, ...patch });
            saving.reset();
          }}
        />
        <div className="clear-data-actions">
          <button type="submit" disabled={saving.isBusy}>
            {text.save}
          </button>
          {proxy.server && (
            <button type="button" disabled={saving.isBusy} onClick={remove}>
              {text.remove}
            </button>
          )}
          <StatusMessage status={saving.status} />
        </div>
      </form>
    </section>
  );
}
