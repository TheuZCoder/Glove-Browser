import { describe, expect, it } from 'vitest';
import { NO_PROXY } from '../../contracts/proxy';
import {
  checkProxyServer,
  normalizeProxyHost,
  normalizeProxySettings,
  proxyRulesFor,
  proxyRulesOf,
} from './proxy';

describe('normalizeProxyHost (CA-05)', () => {
  it.each([
    ['127.0.0.1', '127.0.0.1'],
    [' Proxy.Exemplo.com ', 'proxy.exemplo.com'],
    ['localhost', 'localhost'],
    ['::1', '[::1]'],
    ['[2001:db8::1]', '[2001:db8::1]'],
  ])('aceita %j', (input, expected) => {
    expect(normalizeProxyHost(input)).toBe(expected);
  });

  it.each([
    '',
    'socks5://127.0.0.1',
    'proxy.com/caminho',
    'usuario@proxy.com',
    'proxy .com',
    'proxy.com:1080',
    '-proxy.com',
    '[::1',
    'a'.repeat(254),
  ])('recusa %j', (input) => {
    expect(normalizeProxyHost(input)).toBeNull();
  });
});

describe('checkProxyServer', () => {
  it('devolve o servidor normalizado', () => {
    expect(checkProxyServer({ kind: 'socks5', host: 'LOCALHOST', port: 9050 })).toEqual({
      ok: true,
      server: { kind: 'socks5', host: 'localhost', port: 9050 },
    });
  });

  it.each([0, 65536, 1.5, Number.NaN])('recusa a porta %j', (port) => {
    expect(checkProxyServer({ kind: 'http', host: 'a.com', port })).toEqual({
      ok: false,
      problem: 'port',
    });
  });

  it('recusa o endereço antes da porta', () => {
    expect(checkProxyServer({ kind: 'http', host: 'a b', port: 0 })).toEqual({
      ok: false,
      problem: 'host',
    });
  });
});

describe('proxyRulesFor (CA-03, CA-07)', () => {
  const server = { kind: 'socks5', host: '127.0.0.1', port: 1080 } as const;

  it('monta a regra do Chromium', () => {
    expect(proxyRulesOf(server)).toBe('socks5://127.0.0.1:1080');
    expect(proxyRulesOf({ kind: 'http', host: '[::1]', port: 8080 })).toBe('http://[::1]:8080');
  });

  it('segue o escopo marcado', () => {
    const onlyPrivate = { server, normalWindows: false, privateWindows: true };
    expect(proxyRulesFor(onlyPrivate, 'normal')).toBeNull();
    expect(proxyRulesFor(onlyPrivate, 'private')).toBe('socks5://127.0.0.1:1080');
  });

  it('sem servidor, as duas sessões seguem o sistema', () => {
    expect(proxyRulesFor(NO_PROXY, 'normal')).toBeNull();
    expect(proxyRulesFor(NO_PROXY, 'private')).toBeNull();
  });
});

describe('normalizeProxySettings', () => {
  it('mantém o que é válido', () => {
    const saved = {
      server: { kind: 'http', host: 'proxy.com', port: 3128 },
      normalWindows: true,
      privateWindows: false,
    };
    expect(normalizeProxySettings(saved)).toEqual(saved);
  });

  it.each([
    undefined,
    null,
    'socks5://x',
    { server: null },
    { server: { kind: 'ftp', host: 'a.com', port: 21 }, normalWindows: true, privateWindows: true },
    { server: { kind: 'http', host: 'a b', port: 80 }, normalWindows: true, privateWindows: true },
    { server: { kind: 'http', host: 'a.com', port: 0 }, normalWindows: true, privateWindows: true },
  ])('volta a "sem proxy" com %j', (raw) => {
    expect(normalizeProxySettings(raw)).toEqual(NO_PROXY);
  });
});
