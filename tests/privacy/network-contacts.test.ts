import { describe, expect, it } from 'vitest';
import {
  contactsFromNetLog,
  contactsFromNodeLog,
  findViolations,
  hostOf,
  type NetLog,
} from './network-contacts';

const netLog = (events: NetLog['events']): NetLog => ({
  constants: {
    logEventTypes: { URL_REQUEST_START_JOB: 1, HOST_RESOLVER_MANAGER_REQUEST: 2, OTHER: 3 },
  },
  events,
});

describe('hostOf', () => {
  it.each([
    ['https://redirector.gvt1.com/edgedl/chrome/dict/en-us-10-2.bdic', 'redirector.gvt1.com'],
    ['http://Dns-Prefetch.example:80', 'dns-prefetch.example'],
    ['raw.githubusercontent.com:443', 'raw.githubusercontent.com'],
    ['127.0.0.1', '127.0.0.1'],
    ['[::1]:8080', '::1'],
  ])('%s → %s', (value, host) => {
    expect(hostOf(value)).toBe(host);
  });

  it('recusa o que não é endereço', () => {
    expect(hostOf('http://')).toBeNull();
  });
});

describe('contactsFromNetLog', () => {
  it('pega requisições e resoluções de nome, e ignora o resto', () => {
    const contacts = contactsFromNetLog(
      netLog([
        { type: 1, params: { url: 'https://redirector.gvt1.com/dict.bdic' } },
        { type: 2, params: { host: 'http://dns-prefetch.example:80' } },
        { type: 3, params: { url: 'https://ignorado.example/' } },
        { type: 1 },
      ]),
    );
    expect(contacts.map(({ host }) => host)).toEqual([
      'redirector.gvt1.com',
      'dns-prefetch.example',
    ]);
  });
});

describe('contactsFromNodeLog', () => {
  it('lê uma linha JSON por contato do processo principal', () => {
    const log = [
      '{"kind":"hook","target":"loaded"}',
      '{"kind":"fetch","target":"https://raw.githubusercontent.com/lista.txt"}',
      '',
      '{"kind":"dns","target":"exemplo.example"}',
    ].join('\n');
    expect(contactsFromNodeLog(log)).toEqual([
      {
        host: 'raw.githubusercontent.com',
        evidence: 'node fetch https://raw.githubusercontent.com/lista.txt',
      },
      { host: 'exemplo.example', evidence: 'node dns exemplo.example' },
    ]);
  });
});

describe('findViolations (CA-01)', () => {
  it('aceita o que o ADR-0005 lista e o servidor do teste', () => {
    expect(
      findViolations([
        { host: 'raw.githubusercontent.com', evidence: 'a' },
        { host: '127.0.0.1', evidence: 'b' },
        { host: 'site1.test', evidence: 'c' },
      ]),
    ).toEqual([]);
  });

  it('aponta o resto, uma vez por evidência', () => {
    const leak = { host: 'redirector.gvt1.com', evidence: 'URL_REQUEST_START_JOB https://x' };
    expect(findViolations([leak, leak])).toEqual([leak]);
  });
});
