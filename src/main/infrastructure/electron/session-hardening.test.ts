import type { Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { hardenSession } from './session-hardening';

const ELECTRON_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
  'glove-browser/0.1.0 Chrome/140.0.7339.41 Electron/45.4.1 Safari/537.36';

type BeforeSendHeaders = (
  details: { url: string; requestHeaders: Record<string, string> },
  callback: (response: { requestHeaders: Record<string, string> }) => void,
) => void;

/** Sessão falsa que guarda os handlers instalados para o teste chamar. */
function hardened() {
  type RequestHandler = (
    contents: unknown,
    permission: string,
    callback: (ok: boolean) => void,
  ) => void;
  const handlers: {
    request?: RequestHandler;
    check?: () => boolean;
    device?: () => boolean;
    beforeSendHeaders?: BeforeSendHeaders;
  } = {};
  const fake = {
    getUserAgent: () => ELECTRON_UA,
    setUserAgent: vi.fn(),
    setPermissionRequestHandler: vi.fn((handler: RequestHandler) => {
      handlers.request = handler;
    }),
    setPermissionCheckHandler: vi.fn((handler: () => boolean) => {
      handlers.check = handler;
    }),
    setDevicePermissionHandler: vi.fn((handler: () => boolean) => {
      handlers.device = handler;
    }),
    setSpellCheckerEnabled: vi.fn(),
    setSpellCheckerLanguages: vi.fn(),
    webRequest: {
      onBeforeSendHeaders: vi.fn((handler: BeforeSendHeaders) => {
        handlers.beforeSendHeaders = handler;
      }),
    },
  };
  // Dublê de fronteira: só os métodos da sessão que o endurecimento usa.
  hardenSession(fake as unknown as Session, { appNames: ['glove-browser'] });
  return { fake, handlers };
}

function sendHeaders(handler: BeforeSendHeaders | undefined, url: string, referer: string) {
  let sent: Record<string, string> | undefined;
  handler?.({ url, requestHeaders: { Referer: referer, Accept: '*/*' } }, ({ requestHeaders }) => {
    sent = requestHeaders;
  });
  return sent;
}

describe('hardenSession', () => {
  it('RF-PRV-05: o User-Agent não revela Electron nem Glove', () => {
    const { fake } = hardened();
    const userAgent = String(fake.setUserAgent.mock.calls[0]?.[0]);
    expect(userAgent).not.toMatch(/electron|glove/i);
    expect(userAgent).toContain('Chrome/140.0.0.0');
  });

  it('nega permissões e aparelhos por padrão, até o portão de permissões assumir', () => {
    const { handlers } = hardened();
    const callback = vi.fn();
    handlers.request?.({}, 'geolocation', callback);
    expect(callback).toHaveBeenCalledWith(false);
    expect(handlers.check?.()).toBe(false);
    expect(handlers.device?.()).toBe(false);
  });

  it('RF-PRV-08: sem corretor e sem idiomas, nenhum dicionário é baixado', () => {
    const { fake } = hardened();
    expect(fake.setSpellCheckerEnabled).toHaveBeenCalledWith(false);
    expect(fake.setSpellCheckerLanguages).toHaveBeenCalledWith([]);
  });

  it('RF-PRV-13: para outro site, o Referer leva só a origem', () => {
    const { handlers } = hardened();
    expect(
      sendHeaders(
        handlers.beforeSendHeaders,
        'https://rastreador.example/pixel',
        'https://banco.example/conta?id=123',
      ),
    ).toEqual({ Referer: 'https://banco.example/', Accept: '*/*', 'Sec-GPC': '1' });
  });

  it('no mesmo site, o Referer segue inteiro', () => {
    const { handlers } = hardened();
    expect(
      sendHeaders(
        handlers.beforeSendHeaders,
        'https://cdn.banco.example/app.js',
        'https://www.banco.example/conta?id=123',
      ),
    ).toEqual({
      Referer: 'https://www.banco.example/conta?id=123',
      Accept: '*/*',
      'Sec-GPC': '1',
    });
  });

  it('RF-PRV-23: todo pedido leva Sec-GPC: 1 (FEAT-076)', () => {
    const { handlers } = hardened();
    expect(
      sendHeaders(handlers.beforeSendHeaders, 'https://loja.example/', 'https://loja.example/'),
    ).toMatchObject({ 'Sec-GPC': '1' });
  });
});
