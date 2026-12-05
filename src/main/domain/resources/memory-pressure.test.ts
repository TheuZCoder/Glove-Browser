import { describe, expect, it } from 'vitest';
import {
  isUnderMemoryPressure,
  oldestBackgroundTab,
  PRESSURE_CEILING_KB,
  PRESSURE_FLOOR_KB,
  pressureThresholdKb,
} from './memory-pressure';
import type { SuspensionCandidate } from './tab-suspension';

const GIB = 1024 * 1024;

function tab(overrides: Partial<SuspensionCandidate>): SuspensionCandidate {
  return {
    id: 1,
    isActive: false,
    isPinned: false,
    hasPage: true,
    isLoading: false,
    inactiveSince: 0,
    isAudible: false,
    usesCameraOrMicrophone: false,
    ...overrides,
  };
}

describe('pressureThresholdKb (FEAT-045)', () => {
  it('é 10% da RAM, entre 512 MiB e 2 GiB', () => {
    expect(pressureThresholdKb(2 * GIB)).toBe(PRESSURE_FLOOR_KB);
    expect(pressureThresholdKb(8 * GIB)).toBeCloseTo(0.8 * GIB);
    expect(pressureThresholdKb(64 * GIB)).toBe(PRESSURE_CEILING_KB);
  });
});

describe('isUnderMemoryPressure', () => {
  it('com folga, não; abaixo do mínimo, sim', () => {
    expect(isUnderMemoryPressure({ totalKb: 8 * GIB, freeKb: 2 * GIB })).toBe(false);
    expect(isUnderMemoryPressure({ totalKb: 8 * GIB, freeKb: 0.5 * GIB })).toBe(true);
  });

  it('num computador com muita RAM, 3 GiB livres ainda é folga', () => {
    expect(isUnderMemoryPressure({ totalKb: 64 * GIB, freeKb: 3 * GIB })).toBe(false);
  });

  it.each([
    { totalKb: 0, freeKb: 0 },
    { totalKb: Number.NaN, freeKb: 1 },
    { totalKb: 8 * GIB, freeKb: -1 },
    { totalKb: 8 * GIB, freeKb: Number.POSITIVE_INFINITY },
  ])('valor que o sistema não informou nunca é pressão: %o', (memory) => {
    expect(isUnderMemoryPressure(memory)).toBe(false);
  });
});

describe('oldestBackgroundTab', () => {
  it('escolhe a aba há mais tempo no fundo', () => {
    expect(
      oldestBackgroundTab([
        tab({ id: 1, inactiveSince: 300 }),
        tab({ id: 2, inactiveSince: 100 }),
        tab({ id: 3, inactiveSince: 200 }),
      ]),
    ).toEqual({ id: 2, inactiveSince: 100 });
  });

  it('nunca a ativa, sem página, carregando, com áudio ou em chamada (RF-RES-02)', () => {
    expect(
      oldestBackgroundTab([
        tab({ id: 1, isActive: true }),
        tab({ id: 2, hasPage: false }),
        tab({ id: 3, isLoading: true }),
        tab({ id: 4, isAudible: true }),
        tab({ id: 5, usesCameraOrMicrophone: true }),
      ]),
    ).toBeNull();
  });

  it('sem abas, nenhuma', () => {
    expect(oldestBackgroundTab([])).toBeNull();
  });
});
