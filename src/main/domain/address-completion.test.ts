import { describe, expect, it } from 'vitest';
import { completionFor } from './address-completion';

describe('completionFor (FEAT-154)', () => {
  it('completa só o domínio, sem www nem caminho', () => {
    expect(completionFor('git', 'https://www.github.com/glove/issues?q=1')).toBe('github.com');
    expect(completionFor('GitH', 'https://github.com/')).toBe('github.com');
  });

  it('segue a forma que a pessoa começou: www, esquema ou os dois', () => {
    const url = 'https://www.github.com/x';
    expect(completionFor('www.gi', url)).toBe('www.github.com');
    expect(completionFor('https://gi', url)).toBe('https://github.com');
    expect(completionFor('https://www.g', url)).toBe('https://www.github.com');
    expect(completionFor('http://gi', 'http://github.com/')).toBe('http://github.com');
  });

  it('mantém a porta e completa nomes sem ponto', () => {
    expect(completionFor('local', 'http://localhost:5173/app')).toBe('localhost:5173');
    expect(completionFor('localhost:51', 'http://localhost:5173/')).toBe('localhost:5173');
  });

  it('domínio internacional legítimo completa em Unicode', () => {
    expect(completionFor('münch', 'https://xn--mnchen-3ya.de/')).toBe('münchen.de');
  });

  it('não completa o que não é começo de domínio', () => {
    const url = 'https://github.com/glove';
    expect(completionFor('github.com', url)).toBeNull();
    expect(completionFor('github.com/gl', url)).toBeNull();
    expect(completionFor('git hub', url)).toBeNull();
    expect(completionFor(' git', url)).toBeNull();
    expect(completionFor('', url)).toBeNull();
    expect(completionFor('hub', url)).toBeNull();
    expect(completionFor('gi?', url)).toBeNull();
  });

  it('esquema pela metade espera o resto', () => {
    expect(completionFor('https:', 'https://github.com/')).toBeNull();
    expect(completionFor('https:/', 'https://github.com/')).toBeNull();
    expect(completionFor('http', 'https://httpbin.org/')).toBe('httpbin.org');
  });

  it('só endereços da web completam', () => {
    expect(completionFor('glo', 'glove://settings')).toBeNull();
    expect(completionFor('fi', 'file:///home/a.txt')).toBeNull();
    expect(completionFor('x', 'não é endereço')).toBeNull();
  });
});
