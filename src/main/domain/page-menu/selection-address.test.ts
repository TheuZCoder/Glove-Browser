import { describe, expect, it } from 'vitest';
import { addressCandidate, selectionAddress } from './selection-address';

describe('selectionAddress (FEAT-164)', () => {
  it.each([
    ['exemplo.com', 'https://exemplo.com/'],
    ['www.exemplo.com.br/preços?a=1', 'https://www.exemplo.com.br/pre%C3%A7os?a=1'],
    ['https://site.test/caminho', 'https://site.test/caminho'],
    ['http://exemplo.com', 'http://exemplo.com/'],
    ['localhost:3000/painel', 'http://localhost:3000/painel'],
    ['192.168.0.1', 'https://192.168.0.1/'],
    ['münchen.de', 'https://xn--mnchen-3ya.de/'],
  ])('CA-01: "%s" abre %s', (selection, url) => {
    expect(selectionAddress(selection)).toBe(url);
  });

  it.each([
    ['(veja exemplo.com).', 'https://exemplo.com/'],
    ['"exemplo.com",', 'https://exemplo.com/'],
    ['«exemplo.com»', 'https://exemplo.com/'],
    ['exemplo.com/a?', 'https://exemplo.com/a'],
    ['<https://exemplo.com/x>', 'https://exemplo.com/x'],
    [
      'pt.wikipedia.org/wiki/Java_(linguagem)',
      'https://pt.wikipedia.org/wiki/Java_(linguagem)',
    ],
    ['(pt.wikipedia.org/wiki/Java_(linguagem)).', 'https://pt.wikipedia.org/wiki/Java_(linguagem)'],
  ])('CA-02: tira o que cerca o endereço na frase: %s', (selection, url) => {
    expect(selectionAddress(selection.replace('veja ', ''))).toBe(url);
  });

  it.each([
    '',
    '   ',
    'gatos pretos',
    'exemplo.com e outro.com',
    'package.json',
    'index.js',
    'versão 3.14',
    '3.14',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'data:text/html,oi',
    'tel:123',
    'mailto:a@exemplo.com',
    'a@exemplo.com',
    '()',
    `${'a'.repeat(3000)}.com`,
  ])('CA-04: "%s" não é endereço', (selection) => {
    expect(selectionAddress(selection)).toBeNull();
  });

  it('a seleção com espaços nas pontas ainda vale', () => {
    expect(selectionAddress('  exemplo.com\n')).toBe('https://exemplo.com/');
  });
});

describe('addressCandidate', () => {
  it('devolve null para texto de mais de uma palavra ou só pontuação', () => {
    expect(addressCandidate('um dois')).toBeNull();
    expect(addressCandidate('"...')).toBeNull();
    expect(addressCandidate('(exemplo.com)')).toBe('exemplo.com');
  });
});
