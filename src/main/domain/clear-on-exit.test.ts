import { describe, expect, it } from 'vitest';
import { CLEAR_ON_EXIT_OFF, MAX_KEEP_SITES } from '../../contracts/clear-on-exit';
import { keepSitesOf, normalizeClearOnExit } from './clear-on-exit';

describe('keepSitesOf (FEAT-046)', () => {
  it('transforma o que foi digitado em sites, sem repetir e em ordem', () => {
    expect(
      keepSitesOf(['https://Mail.Exemplo.com/caixa', 'www.exemplo.com', 'banco.com.br', '  ']),
    ).toEqual(['banco.com.br', 'exemplo.com']);
  });

  it('recusa a lista inteira se algo não é site (CA-05)', () => {
    expect(keepSitesOf(['exemplo.com', 'não é site'])).toBeNull();
  });

  it('recusa mais sites do que o limite', () => {
    const sites = Array.from({ length: MAX_KEEP_SITES + 1 }, (_, index) => `s${index}.com`);
    expect(keepSitesOf(sites)).toBeNull();
    expect(keepSitesOf(sites.slice(1))).toHaveLength(MAX_KEEP_SITES);
  });
});

describe('normalizeClearOnExit', () => {
  it.each([undefined, null, 'sim', { enabled: 'sim', keepSites: [] }, { enabled: true }])(
    'valor estragado (%j) vira desligado',
    (raw) => {
      expect(normalizeClearOnExit(raw)).toEqual(CLEAR_ON_EXIT_OFF);
    },
  );

  it('descarta só os sites inválidos', () => {
    expect(
      normalizeClearOnExit({ enabled: true, keepSites: ['b.com', 1, 'a b', 'a.com', 'b.com'] }),
    ).toEqual({ enabled: true, keepSites: ['a.com', 'b.com'] });
  });
});
