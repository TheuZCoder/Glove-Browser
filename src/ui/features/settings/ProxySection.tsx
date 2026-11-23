import { useState, type SubmitEvent } from 'react';
import {
  MAX_PROXY_HOST_LENGTH,
  PROXY_KINDS,
  type ProxyKind,
  type ProxySettings,
} from '../../../contracts/proxy';
import type { Result } from '../../../contracts/result';
import { t } from '../../i18n';

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; text: string }
  | { kind: 'error'; text: string };

const KIND_LABELS: Record<ProxyKind, string> = { socks5: 'SOCKS5', http: 'HTTP' };

/**
 * Proteção de IP (FEAT-033, ADR-0006): um proxy SOCKS5 ou HTTP para as janelas normais, as
 * privadas ou as duas. O formulário começa com o que está salvo; o principal confere o endereço.
 */
export function ProxySection({ proxy }: { proxy: ProxySettings }) {
  const text = t.settings.proxy;
  const [kind, setKind] = useState<ProxyKind>(proxy.server?.kind ?? 'socks5');
  const [host, setHost] = useState(proxy.server?.host ?? '');
  const [port, setPort] = useState(proxy.server ? String(proxy.server.port) : '');
  const [normalWindows, setNormalWindows] = useState(proxy.normalWindows);
  const [privateWindows, setPrivateWindows] = useState(proxy.privateWindows);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const edited = () => {
    setStatus({ kind: 'idle' });
  };

  function send(next: ProxySettings, doneText: string): void {
    setStatus({ kind: 'busy' });
    void window.glove.settings.setProxy(next).then((result: Result<void>) => {
      if (result.ok) setStatus({ kind: 'done', text: doneText });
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

  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const server = { kind, host, port: port.trim() === '' ? 0 : Number(port) };
    send({ server, normalWindows, privateWindows }, text.saved);
  }

  function remove(): void {
    setHost('');
    setPort('');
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
        <fieldset className="clear-data-kinds proxy-kinds">
          <legend>{text.kind}</legend>
          {PROXY_KINDS.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="proxy-kind"
                checked={kind === option}
                onChange={() => {
                  setKind(option);
                  edited();
                }}
              />
              {KIND_LABELS[option]}
            </label>
          ))}
        </fieldset>
        <label className="clear-data-field">
          {text.host}
          <input
            value={host}
            maxLength={MAX_PROXY_HOST_LENGTH + 2}
            placeholder="127.0.0.1"
            spellCheck={false}
            autoComplete="off"
            required
            onChange={(event) => {
              setHost(event.target.value);
              edited();
            }}
          />
        </label>
        <label className="clear-data-field">
          {text.port}
          <input
            value={port}
            inputMode="numeric"
            maxLength={5}
            placeholder="1080"
            autoComplete="off"
            required
            onChange={(event) => {
              setPort(event.target.value);
              edited();
            }}
          />
        </label>
        <fieldset className="clear-data-kinds">
          <legend>{text.where}</legend>
          <label>
            <input
              type="checkbox"
              checked={normalWindows}
              onChange={(event) => {
                setNormalWindows(event.target.checked);
                edited();
              }}
            />
            {text.normalWindows}
          </label>
          <label>
            <input
              type="checkbox"
              checked={privateWindows}
              onChange={(event) => {
                setPrivateWindows(event.target.checked);
                edited();
              }}
            />
            {text.privateWindows}
          </label>
        </fieldset>
        <div className="clear-data-actions">
          <button type="submit" disabled={status.kind === 'busy'}>
            {text.save}
          </button>
          {proxy.server && (
            <button type="button" disabled={status.kind === 'busy'} onClick={remove}>
              {text.remove}
            </button>
          )}
          <span role="status" className={status.kind === 'error' ? 'settings-warning' : ''}>
            {status.kind === 'done' || status.kind === 'error' ? status.text : ''}
          </span>
        </div>
      </form>
    </section>
  );
}
