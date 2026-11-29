import { describe, expect, it } from 'vitest';
import { dayOf, forgottenSites, MAX_SITES_PER_CLEANUP, monthOf } from './forgotten-sites';

describe('faxina de sites esquecidos (FEAT-108)', () => {
  it('conta o dia em UTC e o mês como AAAA-MM', () => {
    expect(dayOf(Date.UTC(1970, 0, 2, 23, 59))).toBe(1);
    expect(monthOf(Date.UTC(2026, 10, 30, 12))).toBe('2026-11');
  });

  it('CA-01: só sai o site sem visita há mais do prazo', () => {
    const lastVisits = new Map([
      ['velho.com', 100],
      ['no-limite.com', 170],
      ['novo.com', 199],
    ]);
    expect(forgottenSites({ lastVisits, today: 200, afterDays: 30, keep: new Set() })).toEqual([
      'velho.com',
    ]);
  });

  it('CA-02: os sites mantidos ficam, e os mais antigos saem primeiro', () => {
    const lastVisits = new Map([
      ['b.com', 10],
      ['a.com', 10],
      ['mantido.com', 1],
      ['c.com', 5],
    ]);
    expect(
      forgottenSites({ lastVisits, today: 100, afterDays: 7, keep: new Set(['mantido.com']) }),
    ).toEqual(['c.com', 'a.com', 'b.com']);
  });

  it('apaga no máximo um lote por vez', () => {
    const lastVisits = new Map(
      Array.from({ length: MAX_SITES_PER_CLEANUP + 5 }, (_, i) => [`s${String(i)}.com`, 0]),
    );
    expect(forgottenSites({ lastVisits, today: 100, afterDays: 7, keep: new Set() })).toHaveLength(
      MAX_SITES_PER_CLEANUP,
    );
  });
});
