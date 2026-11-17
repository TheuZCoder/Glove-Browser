import { describe, expect, it } from 'vitest';
import { HttpExceptions, httpsUpgradeOf, isExemptFromHttpsUpgrade } from './https-first';

const none = () => false;

describe('httpsUpgradeOf', () => {
  it('troca http por https mantendo caminho, consulta e porta', () => {
    expect(httpsUpgradeOf('http://example.com/a?b=1#c', none)).toBe('https://example.com/a?b=1#c');
    expect(httpsUpgradeOf('http://example.com:8080/', none)).toBe('https://example.com:8080/');
  });

  it('não mexe no que já é https ou não é web', () => {
    expect(httpsUpgradeOf('https://example.com/', none)).toBeNull();
    expect(httpsUpgradeOf('ftp://example.com/', none)).toBeNull();
    expect(httpsUpgradeOf('não é url', none)).toBeNull();
  });

  it('não troca em endereço local', () => {
    expect(httpsUpgradeOf('http://localhost:3000/', none)).toBeNull();
    expect(httpsUpgradeOf('http://192.168.0.1/', none)).toBeNull();
    expect(httpsUpgradeOf('http://news.alpha.test:9000/', none)).toBeNull();
  });

  it('respeita o HTTP aceito pelo usuário no host', () => {
    const exceptions = new HttpExceptions();
    exceptions.allow('Old.Example.com');
    const allowed = (host: string) => exceptions.isAllowed(host);
    expect(httpsUpgradeOf('http://old.example.com/', allowed)).toBeNull();
    expect(httpsUpgradeOf('http://www.old.example.com/', allowed)).toBe(
      'https://www.old.example.com/',
    );
  });
});

describe('isExemptFromHttpsUpgrade', () => {
  it.each([
    'localhost',
    'app.localhost',
    'intranet',
    '127.0.0.1',
    '10.0.0.2',
    '[::1]',
    'impressora.local',
    'site.test',
    'nas.home.arpa',
    'router.lan',
    'build.internal',
  ])('%s fica fora', (host) => {
    expect(isExemptFromHttpsUpgrade(host)).toBe(true);
  });

  it.each(['example.com', 'news.example.co.uk', 'glove.dev'])('%s é tentado em HTTPS', (host) => {
    expect(isExemptFromHttpsUpgrade(host)).toBe(false);
  });
});
