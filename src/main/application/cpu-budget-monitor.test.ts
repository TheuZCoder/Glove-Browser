import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CpuSample } from '../domain/resources/cpu-budget';
import { CpuBudgetMonitor, type CpuBudgetDependencies } from './cpu-budget-monitor';

const busy: CpuSample = {
  contentsId: 7,
  site: 'minerador.test',
  cpuPercent: 99,
  isAudible: false,
  isPlaying: false,
};

function setup() {
  let samples: CpuSample[] = [busy];
  const deps = {
    sample: vi.fn(() => samples),
    budgetPercent: vi.fn((): number | null => 60),
    isExemptSite: vi.fn(() => false),
    setThrottled: vi.fn(() => Promise.resolve()),
    hasPages: vi.fn(() => true),
    onChange: vi.fn(),
    logger: { warn: vi.fn(), error: vi.fn() },
  } satisfies CpuBudgetDependencies;
  const monitor = new CpuBudgetMonitor(deps);
  return {
    monitor,
    deps,
    setSamples: (next: CpuSample[]) => (samples = next),
    checkTimes: async (times: number) => {
      for (let round = 0; round < times; round++) await monitor.check();
    },
  };
}

describe('CpuBudgetMonitor (FEAT-053)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('CA-01: mede só com página aberta e perfil com limite', () => {
    const { monitor, deps } = setup();
    deps.hasPages.mockReturnValue(false);
    monitor.reschedule();
    vi.advanceTimersByTime(60_000);
    expect(deps.sample).not.toHaveBeenCalled();

    deps.hasPages.mockReturnValue(true);
    deps.budgetPercent.mockReturnValue(null);
    monitor.reschedule();
    vi.advanceTimersByTime(60_000);
    expect(deps.sample).not.toHaveBeenCalled();

    deps.budgetPercent.mockReturnValue(60);
    monitor.reschedule();
    vi.advanceTimersByTime(10_000);
    expect(deps.sample).toHaveBeenCalledTimes(1);
  });

  it('CA-02: freia a página que abusa por 30 s e avisa a UI', async () => {
    const { monitor, deps, checkTimes } = setup();
    await checkTimes(2);
    expect(monitor.isLimited(7)).toBe(false);
    await checkTimes(1);
    expect(deps.setThrottled).toHaveBeenCalledWith(7, true);
    expect(monitor.isLimited(7)).toBe(true);
    expect(deps.onChange).toHaveBeenCalled();
  });

  it('CA-03: liberar o site solta a página', async () => {
    const { monitor, deps, checkTimes } = setup();
    await checkTimes(3);
    await monitor.releaseSite('minerador.test');
    expect(deps.setThrottled).toHaveBeenLastCalledWith(7, false);
    expect(monitor.isLimited(7)).toBe(false);
  });

  it('CA-04: a página que fecha ou muda de site perde o freio', async () => {
    const { monitor, deps, checkTimes, setSamples } = setup();
    await checkTimes(3);
    setSamples([{ ...busy, site: 'outro.test', cpuPercent: 1 }]);
    await monitor.check();
    expect(deps.setThrottled).toHaveBeenLastCalledWith(7, false);
    expect(monitor.isLimited(7)).toBe(false);
  });

  it('CA-05: trocar para Desempenho solta tudo e para de medir', async () => {
    const { monitor, deps, checkTimes } = setup();
    monitor.reschedule();
    await checkTimes(3);
    deps.budgetPercent.mockReturnValue(null);
    monitor.reschedule();
    await Promise.resolve();
    expect(deps.setThrottled).toHaveBeenLastCalledWith(7, false);
    deps.sample.mockClear();
    vi.advanceTimersByTime(60_000);
    expect(deps.sample).not.toHaveBeenCalled();
  });

  it('registra a falha sem derrubar a medição', async () => {
    const { monitor, deps } = setup();
    deps.sample.mockImplementation(() => {
      throw new Error('métricas');
    });
    await monitor.check();
    expect(deps.logger.error).toHaveBeenCalled();
  });
});
