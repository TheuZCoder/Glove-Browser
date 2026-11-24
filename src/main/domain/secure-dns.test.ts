import { describe, expect, it } from 'vitest';
import {
  dohTemplateOf,
  hostResolverOptions,
  normalizeDohTemplate,
  normalizeSecureDnsSettings,
} from './secure-dns';

describe('normalizeDohTemplate', () => {
  it.each([
    ['https://dns.exemplo.net/dns-query', 'https://dns.exemplo.net/dns-query'],
    ['  https://dns.exemplo.net/dns-query  ', 'https://dns.exemplo.net/dns-query'],
    ['https://dns.exemplo.net/dns-query{?dns}', 'https://dns.exemplo.net/dns-query{?dns}'],
    ['https://[2620:fe::fe]/dns-query', 'https://[2620:fe::fe]/dns-query'],
  ])('aceita %s', (input, expected) => {
    expect(normalizeDohTemplate(input)).toBe(expected);
  });

  it.each([
    ['', 'vazio'],
    ['http://dns.exemplo.net/dns-query', 'sem HTTPS'],
    ['dns.exemplo.net', 'sem esquema'],
    ['https://usuario:senha@dns.exemplo.net/dns-query', 'com credenciais'],
    ['https://dns.exemplo.net/dns-query#x', 'com fragmento'],
    ['https://dns.exemplo.net/{x}', 'com outra variável'],
    ['https://dns exemplo.net/', 'com espaço'],
    [`https://dns.exemplo.net/${'a'.repeat(600)}`, 'longo demais'],
  ])('recusa %s (%s)', (input) => {
    expect(normalizeDohTemplate(input)).toBeNull();
  });
});

describe('hostResolverOptions (CA-01, CA-02)', () => {
  it('DNS do sistema: DoH desligado, sem a troca automática por dns.google', () => {
    expect(hostResolverOptions({ mode: 'system' })).toEqual({
      secureDnsMode: 'off',
      secureDnsServers: [],
    });
  });

  it('provedor: só DoH, só aquele servidor', () => {
    expect(hostResolverOptions({ mode: 'provider', provider: 'quad9' })).toEqual({
      secureDnsMode: 'secure',
      secureDnsServers: ['https://dns.quad9.net/dns-query'],
    });
  });

  it('endereço próprio: só DoH, só aquele servidor', () => {
    const template = 'https://dns.exemplo.net/dns-query';
    expect(hostResolverOptions({ mode: 'custom', template })).toEqual({
      secureDnsMode: 'secure',
      secureDnsServers: [template],
    });
    expect(dohTemplateOf({ mode: 'custom', template })).toBe(template);
  });
});

describe('normalizeSecureDnsSettings', () => {
  it('mantém o que é válido', () => {
    expect(normalizeSecureDnsSettings({ mode: 'provider', provider: 'mullvad' })).toEqual({
      mode: 'provider',
      provider: 'mullvad',
    });
    expect(
      normalizeSecureDnsSettings({ mode: 'custom', template: 'https://dns.exemplo.net/q' }),
    ).toEqual({ mode: 'custom', template: 'https://dns.exemplo.net/q' });
  });

  it.each([
    null,
    'quad9',
    { mode: 'provider', provider: 'desconhecido' },
    { mode: 'custom', template: 'http://inseguro.example/' },
    { mode: 'outro' },
  ])('volta ao DNS do sistema com %j', (raw) => {
    expect(normalizeSecureDnsSettings(raw)).toEqual({ mode: 'system' });
  });
});
