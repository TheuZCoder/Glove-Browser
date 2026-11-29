import { describe, expect, it } from 'vitest';
import { readableHostOf, readableUrlOf } from './readable-url';

describe('readableUrlOf', () => {
  it.each([
    ['https://xn--mnchen-3ya.de/karte?q=1#a', 'https://münchen.de/karte?q=1#a'],
    ['https://xn--aa-4iaz.com.br/', 'https://açaí.com.br/'],
    ['https://xn--strae-oqa.de/', 'https://straße.de/'],
    ['https://xn--e1afmkfd.xn--p1ai/', 'https://пример.рф/'],
    ['https://xn--mxahbxey0c.gr/', 'https://εχαμπλε.gr/'],
    ['https://xn--fiqs8s.cn/', 'https://中国.cn/'],
    ['https://xn--1lqs71d.jp/', 'https://東京.jp/'],
    ['https://xn--4dkp5a8a.jp/', 'https://ラーメン.jp/'],
    ['https://xn--3e0b707e.kr/', 'https://한국.kr/'],
    ['https://xn--mgbh0fb.com/', 'https://مثال.com/'],
    ['http://www.xn--mnchen-3ya.de:8080/x', 'http://www.münchen.de:8080/x'],
  ])('mostra o nome internacional legítimo em Unicode (CA-06): %s', (url, readable) => {
    expect(readableUrlOf(url)).toBe(readable);
  });

  it.each([
    ['disfarce todo em cirílico', 'https://xn--80ak6aa92e.com/'],
    ['disfarce com um "а" cirílico', 'https://www.xn--pple-43d.com/'],
    ['latino com armênio que imita o "o"', 'https://xn--ggle-vifa.com/'],
    ['latino estendido que imita o "a"', 'https://xn--pple-p5b.com/'],
    ['Punycode inválido', 'https://xn--a-ecp.ru/'],
  ])('deixa em Punycode o que pode enganar (CA-07): %s', (_case, url) => {
    expect(readableUrlOf(url)).toBe(url);
  });

  it.each([
    'https://example.com/xn--mnchen-3ya',
    'https://example.com/',
    'about:blank',
    'glove://settings',
    'não é endereço xn--',
    '',
  ])('não mexe no endereço sem domínio internacional: %s', (url) => {
    expect(readableUrlOf(url)).toBe(url);
  });

  it('só troca o domínio, mesmo que o caminho repita o Punycode', () => {
    expect(readableUrlOf('https://xn--mnchen-3ya.de/xn--mnchen-3ya.de')).toBe(
      'https://münchen.de/xn--mnchen-3ya.de',
    );
  });
});

describe('readableHostOf', () => {
  it('recusa o domínio sem Punycode', () => {
    expect(readableHostOf('example.com')).toBeNull();
  });

  it('recusa um rótulo que mistura dois alfabetos não latinos (cirílico com armênio)', () => {
    // "бբ": a regra do disfarce não pega essa mistura, mas ela também não fica legível.
    expect(readableHostOf('xn--90a42d.am')).toBeNull();
  });
});
