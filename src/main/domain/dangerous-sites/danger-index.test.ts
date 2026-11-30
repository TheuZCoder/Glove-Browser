import { describe, expect, it } from 'vitest';
import { candidateKeys, DangerIndex, entryKey, hash53 } from './danger-index';

const LISTS = [
  [
    '! Title: Online Malicious URL Blocklist',
    '1.2.3.4',
    '||5.6.7.8/bins/x86^$all',
    '||raw.example.com/user/repo/main/app-1.3.zip^$all',
    '||cdn.test/avatar/abc?s=96^$all',
  ].join('\n'),
  ['! Title: Phishing URL Blocklist', 'banco-falso.top', '', 'example.com##.ad'].join('\n'),
];

describe('entryKey (FEAT-119)', () => {
  it('domínio, endereço com caminho, e o que não é endereço', () => {
    expect(entryKey('banco-falso.top')).toBe('h:banco-falso.top');
    expect(entryKey('||Golpe.COM^')).toBe('h:golpe.com');
    expect(entryKey('||5.6.7.8/bins/x86^$all')).toBe('u:5.6.7.8/bins/x86');
    expect(entryKey('! comentário')).toBeNull();
    expect(entryKey('@@||bom.com^')).toBeNull();
    expect(entryKey('example.com##.ad')).toBeNull();
    expect(entryKey('/anuncio-*.js')).toBeNull();
  });
});

describe('candidateKeys', () => {
  it('subdomínios e prefixos do caminho', () => {
    expect(candidateKeys('https://a.golpe.com/x/y.zip?v=1')).toEqual([
      'h:a.golpe.com',
      'u:a.golpe.com/x',
      'u:a.golpe.com/x/y.zip',
      'u:a.golpe.com/x/y.zip?v=1',
      'h:golpe.com',
      'u:golpe.com/x',
      'u:golpe.com/x/y.zip',
      'u:golpe.com/x/y.zip?v=1',
    ]);
  });

  it('IP não vira sufixo; o que não é http(s) não tem chave', () => {
    expect(candidateKeys('http://1.2.3.4/')).toEqual(['h:1.2.3.4']);
    expect(candidateKeys('glove://newtab')).toEqual([]);
    expect(candidateKeys('não é endereço')).toEqual([]);
  });
});

describe('DangerIndex', () => {
  const index = DangerIndex.fromLists(LISTS);

  it('acha domínio, subdomínio, arquivo e IP da lista', () => {
    expect(index.matches('https://banco-falso.top/login')).toBe(true);
    expect(index.matches('https://www.banco-falso.top/')).toBe(true);
    expect(index.matches('http://5.6.7.8/bins/x86')).toBe(true);
    expect(index.matches('http://1.2.3.4:8080/qualquer')).toBe(true);
    expect(index.matches('https://raw.example.com/user/repo/main/app-1.3.zip')).toBe(true);
    expect(index.matches('https://cdn.test/avatar/abc?s=96')).toBe(true);
  });

  it('não acha o resto do mesmo site, nem site parecido', () => {
    expect(index.matches('https://raw.example.com/user/repo/main/outro.zip')).toBe(false);
    expect(index.matches('http://5.6.7.8/')).toBe(false);
    expect(index.matches('https://banco-falso.top.br/')).toBe(false);
    expect(index.matches('https://example.com/')).toBe(false);
  });

  it('salva e lê de volta; arquivo de outro formato é recusado', () => {
    const copy = DangerIndex.fromBytes(index.toBytes());
    expect(copy.size).toBe(index.size);
    expect(copy.matches('https://banco-falso.top/')).toBe(true);
    // Começando num byte ímpar, como um Buffer do disco pode vir.
    const shifted = new Uint8Array(index.toBytes().byteLength + 1);
    shifted.set(index.toBytes(), 1);
    expect(DangerIndex.fromBytes(shifted.subarray(1)).size).toBe(index.size);
    expect(() => DangerIndex.fromBytes(new Uint8Array(12))).toThrow();
  });

  it('linhas repetidas viram um número só', () => {
    expect(DangerIndex.fromLists(['a.com\na.com\n||a.com^']).size).toBe(1);
  });

  it('o hash cabe num número inteiro exato', () => {
    expect(Number.isSafeInteger(hash53('h:golpe.com'))).toBe(true);
  });
});
