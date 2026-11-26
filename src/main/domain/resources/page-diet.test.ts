import { describe, expect, it } from 'vitest';
import { DIET_BUDGET_BYTES, isTrimmable, responseBytes } from './page-diet';

describe('dieta de página', () => {
  it('só o perfil Economia tem peso máximo', () => {
    expect(DIET_BUDGET_BYTES.economy).toBe(3 * 1024 * 1024);
    expect(DIET_BUDGET_BYTES.balanced).toBeNull();
    expect(DIET_BUDGET_BYTES.performance).toBeNull();
  });

  it('para vídeo, áudio e fontes; nunca a página, scripts nem imagens', () => {
    expect(isTrimmable('media')).toBe(true);
    expect(isTrimmable('font')).toBe(true);
    for (const type of ['mainFrame', 'subFrame', 'script', 'stylesheet', 'image', 'xhr']) {
      expect(isTrimmable(type)).toBe(false);
    }
  });

  it('conta o Content-Length, sem cache e sem valores estranhos', () => {
    expect(responseBytes({ 'Content-Length': ['2048'] }, false)).toBe(2048);
    expect(responseBytes({ 'content-length': ['10'] }, false)).toBe(10);
    expect(responseBytes({ 'content-length': ['10'] }, true)).toBe(0);
    expect(responseBytes({ 'content-length': ['abc'] }, false)).toBe(0);
    expect(responseBytes({ 'content-length': ['-5'] }, false)).toBe(0);
    expect(responseBytes({}, false)).toBe(0);
    expect(responseBytes(undefined, false)).toBe(0);
  });
});
