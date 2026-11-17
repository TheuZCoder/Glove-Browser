import { describe, expect, it } from 'vitest';
import { FILTER_UPDATE_INTERVAL_MS, isFilterUpdateDue } from './filter-updates';

const NOW = Date.UTC(2026, 10, 16);

describe('isFilterUpdateDue', () => {
  it('pede atualização quando as listas têm 24 h ou mais (CA-02)', () => {
    const updatedAt = NOW - FILTER_UPDATE_INTERVAL_MS;
    expect(isFilterUpdateDue({ enabled: true, updatedAt, now: NOW })).toBe(true);
  });

  it('não pede com listas recentes', () => {
    const updatedAt = NOW - FILTER_UPDATE_INTERVAL_MS + 1;
    expect(isFilterUpdateDue({ enabled: true, updatedAt, now: NOW })).toBe(false);
  });

  it('nunca pede com a atualização desligada (CA-04)', () => {
    expect(isFilterUpdateDue({ enabled: false, updatedAt: 0, now: NOW })).toBe(false);
    expect(isFilterUpdateDue({ enabled: false, updatedAt: null, now: NOW })).toBe(false);
  });

  it('pede quando a data é desconhecida ou está no futuro', () => {
    expect(isFilterUpdateDue({ enabled: true, updatedAt: null, now: NOW })).toBe(true);
    expect(isFilterUpdateDue({ enabled: true, updatedAt: NOW + 1, now: NOW })).toBe(true);
  });
});
