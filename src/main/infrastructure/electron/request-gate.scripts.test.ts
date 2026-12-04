import type { Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { NO_SCRIPTS_POLICY, RequestGate, withNoScriptsPolicy } from './request-gate';

type Listener = (details: object, callback: (response: object) => void) => void;

function fakeSession() {
  const listeners: { request: Listener | null; headers: Listener | null } = {
    request: null,
    headers: null,
  };
  const keep = (slot: keyof typeof listeners) =>
    vi.fn((...args: unknown[]) => {
      listeners[slot] = (args.length === 2 ? args[1] : args[0]) as Listener | null;
    });
  const onBeforeRequest = keep('request');
  const onHeadersReceived = keep('headers');
  const session = { webRequest: { onBeforeRequest, onHeadersReceived } } as unknown as Session;
  const send = (slot: keyof typeof listeners, details: object) => {
    const callback = vi.fn();
    listeners[slot]?.(details, callback);
    return callback;
  };
  return { session, listeners, onHeadersReceived, send };
}

const OFF_PAGE = 7;
const offFor = (details: { webContentsId?: number }) => details.webContentsId === OFF_PAGE;

describe('RequestGate: JavaScript desligado (FEAT-093)', () => {
  it('cancela só os scripts da página desligada', () => {
    const { session, send } = fakeSession();
    const gate = new RequestGate(session);
    gate.setScriptsOff(offFor);
    const script = { webContentsId: OFF_PAGE, url: 'https://a.test/x.js', resourceType: 'script' };
    expect(send('request', script)).toHaveBeenCalledWith({ cancel: true });
    expect(send('request', { ...script, resourceType: 'image' })).toHaveBeenCalledWith({});
    expect(send('request', { ...script, webContentsId: 8 })).toHaveBeenCalledWith({});
  });

  it('o HTML da página desligada ganha a CSP, mantendo a do site', () => {
    const { session, send } = fakeSession();
    const gate = new RequestGate(session);
    gate.setScriptsOff(offFor);
    const callback = send('headers', {
      webContentsId: OFF_PAGE,
      url: 'https://a.test/',
      resourceType: 'mainFrame',
      responseHeaders: { 'content-security-policy': ["default-src 'self'"] },
    });
    expect(callback).toHaveBeenCalledWith({
      responseHeaders: { 'content-security-policy': ["default-src 'self'", NO_SCRIPTS_POLICY] },
    });
    // Imagem e outras páginas passam como vieram.
    expect(
      send('headers', {
        webContentsId: OFF_PAGE,
        url: 'https://a.test/i.png',
        resourceType: 'image',
      }),
    ).toHaveBeenCalledWith({});
    expect(
      send('headers', { webContentsId: 8, url: 'https://b.test/', resourceType: 'mainFrame' }),
    ).toHaveBeenCalledWith({});
  });

  it('com o bloqueador, a CSP entra na resposta dele, e um cancelamento fica cancelado', () => {
    const { session, send } = fakeSession();
    const gate = new RequestGate(session);
    gate.setScriptsOff(offFor);
    gate.setHeadersHandler((_details, callback) => {
      callback({ responseHeaders: { 'X-Glove': 'sim' } });
    });
    const page = { webContentsId: OFF_PAGE, url: 'https://a.test/', resourceType: 'subFrame' };
    expect(send('headers', page)).toHaveBeenCalledWith({
      responseHeaders: { 'X-Glove': ['sim'], 'Content-Security-Policy': [NO_SCRIPTS_POLICY] },
    });
    gate.setHeadersHandler((_details, callback) => {
      callback({ cancel: true });
    });
    expect(send('headers', page)).toHaveBeenCalledWith({ cancel: true });
  });

  it('sem lista e sem bloqueador, não ouve as respostas', () => {
    const { session, onHeadersReceived, listeners } = fakeSession();
    const gate = new RequestGate(session);
    gate.setScriptsOff(offFor);
    gate.setScriptsOff(null);
    expect(onHeadersReceived).toHaveBeenLastCalledWith(null);
    expect(listeners.headers).toBeNull();
  });

  it('withNoScriptsPolicy cria o cabeçalho quando não há', () => {
    expect(withNoScriptsPolicy(undefined)).toEqual({
      'Content-Security-Policy': [NO_SCRIPTS_POLICY],
    });
  });
});

describe('RequestGate: leitor de respostas (FEAT-116)', () => {
  it('lê a resposta sem mudá-la e sai quando não é mais preciso', () => {
    const { session, send, onHeadersReceived } = fakeSession();
    const gate = new RequestGate(session);
    const observer = vi.fn();
    gate.setHeadersObserver(observer);
    const details = { url: 'https://a.test/', resourceType: 'mainFrame', responseHeaders: {} };
    expect(send('headers', details)).toHaveBeenCalledWith({});
    expect(observer).toHaveBeenCalledWith(details);
    gate.setHeadersObserver(null);
    expect(onHeadersReceived).toHaveBeenLastCalledWith(null);
  });
});
