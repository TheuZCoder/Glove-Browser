import { describe, expect, it } from 'vitest';
import {
  CPU_STRIKES_TO_THROTTLE,
  judgeCpuUse,
  shareAudioByProcess,
  type CpuSample,
} from './cpu-budget';

const sample = (overrides: Partial<CpuSample> = {}): CpuSample => ({
  contentsId: 1,
  site: 'minerador.test',
  cpuPercent: 95,
  isAudible: false,
  ...overrides,
});
const never = () => false;

function run(samples: CpuSample[], rounds: number, isExempt = never) {
  let strikes: ReadonlyMap<number, number> = new Map();
  let throttle: number[] = [];
  for (let round = 0; round < rounds; round++) {
    ({ strikes, throttle } = judgeCpuUse(samples, strikes, 60, isExempt));
  }
  return { strikes, throttle };
}

describe('judgeCpuUse (FEAT-053)', () => {
  it('CA-01: freia só depois de medições seguidas acima do limite', () => {
    expect(run([sample()], CPU_STRIKES_TO_THROTTLE - 1).throttle).toEqual([]);
    expect(run([sample()], CPU_STRIKES_TO_THROTTLE).throttle).toEqual([1]);
  });

  it('CA-02: um pico passageiro não acumula', () => {
    const { strikes } = judgeCpuUse([sample()], new Map(), 60, never);
    const calm = judgeCpuUse([sample({ cpuPercent: 10 })], strikes, 60, never);
    expect(calm.strikes.size).toBe(0);
  });

  it('CA-03: nunca freia site liberado, aba com áudio ou sem site', () => {
    expect(run([sample()], 5, () => true).throttle).toEqual([]);
    expect(run([sample({ isAudible: true })], 5).throttle).toEqual([]);
    expect(run([sample({ site: null })], 5).throttle).toEqual([]);
  });

  it('CA-04: sem orçamento no perfil Desempenho', () => {
    expect(judgeCpuUse([sample()], new Map([[1, 9]]), null, never).throttle).toEqual([]);
  });
});

describe('shareAudioByProcess (FEAT-064)', () => {
  it('CA-04: uma aba tocando áudio protege as vizinhas do mesmo processo', () => {
    const samples = shareAudioByProcess([
      { ...sample({ contentsId: 1 }), pid: 10 },
      { ...sample({ contentsId: 2, isAudible: true }), pid: 10 },
      { ...sample({ contentsId: 3 }), pid: 20 },
    ]);
    expect(samples.map(({ contentsId, isAudible }) => [contentsId, isAudible])).toEqual([
      [1, true],
      [2, true],
      [3, false],
    ]);
    expect(run(samples, CPU_STRIKES_TO_THROTTLE).throttle).toEqual([3]);
  });
});
