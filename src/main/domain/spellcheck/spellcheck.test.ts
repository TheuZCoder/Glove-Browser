import { describe, expect, it } from 'vitest';
import { spellcheckAvailable, spellcheckLanguages } from './spellcheck';

describe('corretor ortográfico (FEAT-099)', () => {
  it('só existe onde o sistema tem corretor próprio', () => {
    expect(spellcheckAvailable('win32')).toBe(true);
    expect(spellcheckAvailable('darwin')).toBe(true);
    expect(spellcheckAvailable('linux')).toBe(false);
  });

  it('usa os idiomas do sistema que o corretor conhece, na ordem do usuário', () => {
    const available = ['en-US', 'pt-BR', 'es-ES', 'pt-PT'];
    expect(spellcheckLanguages(['pt-BR', 'en-US'], available)).toEqual(['pt-BR', 'en-US']);
    expect(spellcheckLanguages(['es-MX'], available)).toEqual(['es-ES']);
    expect(spellcheckLanguages(['PT-br', 'pt-BR'], available)).toEqual(['pt-BR']);
    expect(spellcheckLanguages(['ja-JP'], available)).toEqual([]);
  });
});
