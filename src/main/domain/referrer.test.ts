import { describe, expect, it } from 'vitest';
import { crossSiteReferrer, referrerHeaderName, withCrossSiteReferrer } from './referrer';

describe('crossSiteReferrer', () => {
  it('CA-01: para outro site, só a origem', () => {
    expect(
      crossSiteReferrer('https://news.example.com/a/b?id=7#x', 'https://cdn.other.net/p.png'),
    ).toBe('https://news.example.com/');
  });

  it('mantém a porta da origem', () => {
    expect(crossSiteReferrer('http://127.0.0.1:8080/pagina', 'http://localhost/x')).toBe(
      'http://127.0.0.1:8080/',
    );
  });

  it('CA-02: no mesmo site, inclusive entre subdomínios, nada muda', () => {
    expect(crossSiteReferrer('https://a.example.com/x?y=1', 'https://example.com/z')).toBeNull();
    expect(crossSiteReferrer('https://example.co.uk/x', 'https://img.example.co.uk/y')).toBeNull();
  });

  it('sufixos privados contam como sites diferentes', () => {
    expect(crossSiteReferrer('https://ana.github.io/repo/', 'https://bia.github.io/')).toBe(
      'https://ana.github.io/',
    );
  });

  it('já só com a origem, nada muda', () => {
    expect(crossSiteReferrer('https://example.com/', 'https://other.net/')).toBeNull();
  });

  it('WebSocket do mesmo host é o mesmo site; de outro, só a origem', () => {
    expect(crossSiteReferrer('https://example.com/chat', 'wss://example.com/socket')).toBeNull();
    expect(crossSiteReferrer('https://example.com/chat', 'wss://push.other.net/')).toBe(
      'https://example.com/',
    );
  });

  it('Referer fora de http(s) ou inválido fica como está', () => {
    expect(crossSiteReferrer('file:///home/user/a.html', 'https://other.net/')).toBeNull();
    expect(crossSiteReferrer('não é endereço', 'https://other.net/')).toBeNull();
  });
});

describe('referrerHeaderName', () => {
  it('acha o cabeçalho em qualquer caixa', () => {
    expect(referrerHeaderName({ Referer: 'x', Accept: '*/*' })).toBe('Referer');
    expect(referrerHeaderName({ referer: 'x' })).toBe('referer');
    expect(referrerHeaderName({ Accept: '*/*' })).toBeNull();
  });
});

describe('withCrossSiteReferrer', () => {
  it('troca só o Referer e mantém os outros cabeçalhos', () => {
    const headers = { Referer: 'https://example.com/a?b=1', Accept: 'image/*' };
    expect(withCrossSiteReferrer(headers, 'https://other.net/p.png')).toEqual({
      Referer: 'https://example.com/',
      Accept: 'image/*',
    });
    expect(headers.Referer).toBe('https://example.com/a?b=1');
  });

  it('sem Referer ou no mesmo site, devolve o mesmo objeto', () => {
    const none = { Accept: '*/*' };
    expect(withCrossSiteReferrer(none, 'https://other.net/')).toBe(none);
    const same = { Referer: 'https://example.com/a' };
    expect(withCrossSiteReferrer(same, 'https://example.com/b')).toBe(same);
  });
});
