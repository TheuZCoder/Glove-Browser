import { describe, expect, it } from 'vitest';
import {
  isExempt,
  MAX_PROTECTION_EXCEPTIONS,
  normalizeExceptions,
  privateExceptions,
  toggleException,
  togglePrivateOverride,
} from './site-exceptions';

describe('toggleException', () => {
  it('adiciona um site novo mantendo a ordem', () => {
    expect(toggleException(['b.com'], 'a.com')).toEqual(['a.com', 'b.com']);
  });

  it('remove um site já liberado (CA-05)', () => {
    expect(toggleException(['a.com', 'b.com'], 'a.com')).toEqual(['b.com']);
  });
});

describe('normalizeExceptions', () => {
  it('descarta entradas inválidas e repetidas', () => {
    expect(normalizeExceptions(['b.com', 1, 'b.com', 'HTTP://x', null, 'a.com'])).toEqual([
      'a.com',
      'b.com',
    ]);
  });

  it('limita o tamanho da lista', () => {
    const many = Array.from({ length: MAX_PROTECTION_EXCEPTIONS + 5 }, (_, i) => `s${i}.com`);
    expect(normalizeExceptions(many)).toHaveLength(MAX_PROTECTION_EXCEPTIONS);
  });
});

describe('isExempt', () => {
  const exceptions = new Set(['example.com']);

  it('vale para qualquer subdomínio do site liberado (CA-02)', () => {
    expect(isExempt(exceptions, 'https://shop.example.com/cart')).toBe(true);
    expect(isExempt(exceptions, 'https://example.com/')).toBe(true);
  });

  it('não vale para outros sites (CA-03)', () => {
    expect(isExempt(exceptions, 'https://other.org/')).toBe(false);
    expect(isExempt(exceptions, 'https://example.com.evil.org/')).toBe(false);
  });

  it('não vale sem documento conhecido', () => {
    expect(isExempt(exceptions, '')).toBe(false);
  });
});

describe('ajustes da janela privada (FEAT-004)', () => {
  const saved = ['saved.com'];

  it('sem ajustes, a janela privada vê as exceções salvas', () => {
    expect(privateExceptions(saved, new Map())).toEqual(['saved.com']);
  });

  it('CA-05: libera um site só para as janelas privadas', () => {
    const overrides = togglePrivateOverride(saved, new Map(), 'other.org');
    expect(privateExceptions(saved, overrides)).toEqual(['other.org', 'saved.com']);
  });

  it('CA-06: religa a proteção de um site salvo só para as janelas privadas', () => {
    const overrides = togglePrivateOverride(saved, new Map(), 'saved.com');
    expect(privateExceptions(saved, overrides)).toEqual([]);
  });

  it('alternar duas vezes volta ao que está salvo e descarta o ajuste', () => {
    for (const site of ['saved.com', 'other.org']) {
      const once = togglePrivateOverride(saved, new Map(), site);
      expect(togglePrivateOverride(saved, once, site).size).toBe(0);
    }
  });
});
