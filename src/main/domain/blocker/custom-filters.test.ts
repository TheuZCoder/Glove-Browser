import { describe, expect, it } from 'vitest';
import { diffRules, isCustomListUrl, ruleLines } from './custom-filters';

describe('ruleLines', () => {
  it('tira vazias, comentários e cabeçalho; mantém regras cosméticas e de exceção', () => {
    const text = [
      '[Adblock Plus 2.0]',
      '! Title: minha lista',
      '',
      '  ||ads.example^  ',
      '# comentário de arquivo hosts',
      '#',
      'example.com##.banner',
      '##.sponsor',
      '@@||ok.example^',
    ].join('\r\n');
    expect(ruleLines(text)).toEqual([
      '||ads.example^',
      'example.com##.banner',
      '##.sponsor',
      '@@||ok.example^',
    ]);
  });
});

describe('isCustomListUrl', () => {
  it.each([
    ['https://example.com/lista.txt', true],
    ['http://example.com/lista.txt', false],
    ['file:///etc/passwd', false],
    ['https://usuario:senha@example.com/l.txt', false],
    ['não é endereço', false],
    [`https://example.com/${'a'.repeat(2100)}`, false],
  ])('%s → %s', (url, expected) => {
    expect(isCustomListUrl(url)).toBe(expected);
  });
});

describe('diffRules', () => {
  it('só o que mudou, sem repetidas', () => {
    expect(diffRules(['a', 'b', 'b'], ['b', 'c', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
  });
});
