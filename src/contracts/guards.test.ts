import { describe, expect, it } from 'vitest';
import { isOneOf, isRecord } from './guards';

describe('isRecord', () => {
  it('aceita objetos e recusa null, listas e valores simples', () => {
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord([])).toBe(false);
    expect(isRecord('texto')).toBe(false);
  });
});

describe('isOneOf', () => {
  it('aceita só os itens da lista', () => {
    const kinds = ['socks5', 'http'] as const;
    expect(isOneOf(kinds, 'http')).toBe(true);
    expect(isOneOf(kinds, 'ftp')).toBe(false);
    expect(isOneOf(kinds, undefined)).toBe(false);
  });
});
