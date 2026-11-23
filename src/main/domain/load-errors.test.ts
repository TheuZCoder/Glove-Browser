import { describe, expect, it } from 'vitest';
import { classifyLoadError, netErrorCode } from './load-errors';

describe('classifyLoadError (RF-NAV-09)', () => {
  it.each([
    ['ERR_NAME_NOT_RESOLVED', 'dns'],
    ['net::ERR_NAME_NOT_RESOLVED', 'dns'],
    ["ERR_NAME_NOT_RESOLVED (-105) loading 'https://nada.test/'", 'dns'],
    ['ERR_DNS_TIMED_OUT', 'dns'],
    ['ERR_INTERNET_DISCONNECTED', 'offline'],
    ['ERR_CONNECTION_REFUSED', 'connection'],
    ['ERR_CONNECTION_RESET', 'connection'],
    ['ERR_PROXY_CONNECTION_FAILED', 'proxy'],
    ['ERR_SOCKS_CONNECTION_FAILED', 'proxy'],
    ['ERR_CONNECTION_TIMED_OUT', 'timeout'],
    ['ERR_CERT_DATE_INVALID', 'tls'],
    ['ERR_CERT_AUTHORITY_INVALID', 'tls'],
    ['ERR_SSL_PROTOCOL_ERROR', 'tls'],
    ['ERR_SSL_VERSION_OR_CIPHER_MISMATCH', 'tls'],
    ['ERR_BLOCKED_BY_CLIENT', 'blocked'],
  ] as const)('%s é %s', (description, kind) => {
    expect(classifyLoadError(description)).toBe(kind);
  });

  it('o que não conhece fica genérico', () => {
    expect(classifyLoadError('ERR_FAILED')).toBe('unknown');
    expect(classifyLoadError('')).toBe('unknown');
    expect(classifyLoadError('algo estranho')).toBe('unknown');
  });
});

describe('netErrorCode', () => {
  it('tira o código da mensagem do loadURL, sem o endereço', () => {
    expect(netErrorCode("ERR_CONNECTION_REFUSED (-102) loading 'http://a.test/?q=1'")).toBe(
      'ERR_CONNECTION_REFUSED',
    );
    expect(netErrorCode('Falha na navegação.')).toBeNull();
  });
});
