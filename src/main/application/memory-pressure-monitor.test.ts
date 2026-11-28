import { describe, expect, it, vi } from 'vitest';
import type { SystemMemory } from '../domain/resources/memory-pressure';
import {
  MemoryPressureMonitor,
  PRESSURE_CHECK_MS,
  PRESSURE_RECHECK_MS,
  type PressureWindow,
} from './memory-pressure-monitor';
import type { OneShotTimer } from './suspension-scheduler';

const GIB = 1024 * 1024;
const PLENTY: SystemMemory = { totalKb: 8 * GIB, freeKb: 4 * GIB };
const LOW: SystemMemory = { totalKb: 8 * GIB, freeKb: 0.2 * GIB };
const MINUTE = 60_000;

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

/** Janela falsa com abas de fundo `{ id: inactiveSince }`; suspender tira a aba. */
function fakeWindow(tabs: Record<number, number>) {
  const state = new Map(Object.entries(tabs).map(([id, since]) => [Number(id), since]));
  const window = {
    state,
    pressureCandidate: vi.fn<PressureWindow['pressureCandidate']>(() => {
      let best: { id: number; inactiveSince: number } | null = null;
      for (const [id, inactiveSince] of state) {
        if (!best || inactiveSince < best.inactiveSince) best = { id, inactiveSince };
      }
      return best;
    }),
    suspendTab: vi.fn<PressureWindow['suspendTab']>((id) => {
      state.delete(id);
      return Promise.resolve(true);
    }),
  };
  return window;
}

function setup(windows: PressureWindow[], memory: SystemMemory = LOW) {
  let time = 10 * MINUTE;
  let armed: { delay: number; callback: () => void } | null = null;
  const timer: OneShotTimer = {
    start: vi.fn((callback: () => void, delay: number) => {
      armed = { delay, callback };
    }),
    stop: vi.fn(() => {
      armed = null;
    }),
  };
  const current = { memory };
  const onError = vi.fn();
  const monitor = new MemoryPressureMonitor({
    windows: () => windows,
    memory: () => current.memory,
    now: () => time,
    timer,
    onError,
  });
  return {
    monitor,
    timer,
    current,
    onError,
    armedDelay: () => armed?.delay ?? null,
    advance: (ms: number) => (time += ms),
    async fire() {
      const due = armed;
      armed = null;
      due?.callback();
      await flush();
    },
  };
}

describe('MemoryPressureMonitor (FEAT-045)', () => {
  it('CA-01: sem aba de fundo, nada fica armado e a memória nem é lida', () => {
    const memory = vi.fn(() => LOW);
    const timer = { start: vi.fn(), stop: vi.fn() };
    const monitor = new MemoryPressureMonitor({
      windows: () => [fakeWindow({})],
      memory,
      now: () => 0,
      timer,
      onError: vi.fn(),
    });
    monitor.reschedule();
    expect(timer.start).not.toHaveBeenCalled();
    expect(memory).not.toHaveBeenCalled();
  });

  it('CA-02: sob pressão, suspende a aba de fundo mais antiga entre todas as janelas', async () => {
    const first = fakeWindow({ 1: 3 * MINUTE });
    const second = fakeWindow({ 7: 1 * MINUTE, 8: 2 * MINUTE });
    const { monitor, fire, armedDelay } = setup([first, second]);
    monitor.reschedule();
    expect(armedDelay()).toBe(PRESSURE_CHECK_MS);
    await fire();
    expect(second.suspendTab).toHaveBeenCalledWith(7);
    expect(first.suspendTab).not.toHaveBeenCalled();
    // Uma por vez; ainda apertado, confere logo de novo.
    expect(armedDelay()).toBe(PRESSURE_RECHECK_MS);
    await fire();
    expect(second.suspendTab).toHaveBeenLastCalledWith(8);
  });

  it('CA-03: com memória sobrando, não suspende nada e confere com folga', async () => {
    const window = fakeWindow({ 1: 0 });
    const { monitor, fire, armedDelay } = setup([window], PLENTY);
    monitor.reschedule();
    await fire();
    expect(window.suspendTab).not.toHaveBeenCalled();
    expect(armedDelay()).toBe(PRESSURE_CHECK_MS);
  });

  it('a aba que acabou de ir para o fundo espera um minuto', async () => {
    const window = fakeWindow({ 1: 10 * MINUTE - 1_000 });
    const { monitor, fire, advance } = setup([window]);
    monitor.reschedule();
    await fire();
    expect(window.suspendTab).not.toHaveBeenCalled();
    advance(MINUTE);
    await fire();
    expect(window.suspendTab).toHaveBeenCalledWith(1);
  });

  it('a última aba de fundo saiu: o temporizador para', async () => {
    const window = fakeWindow({ 1: 0 });
    const { monitor, fire, armedDelay } = setup([window]);
    monitor.reschedule();
    await fire();
    expect(armedDelay()).toBeNull();
    monitor.reschedule();
    expect(armedDelay()).toBeNull();
  });

  it('muitas mudanças nas abas não rearmam o temporizador', () => {
    const { monitor, timer } = setup([fakeWindow({ 1: 0 })]);
    for (let i = 0; i < 20; i += 1) monitor.reschedule();
    expect(timer.start).toHaveBeenCalledOnce();
  });

  it('a aba de fundo voltou a ser a ativa: desarma', () => {
    const window = fakeWindow({ 1: 0 });
    const { monitor, timer, armedDelay } = setup([window]);
    monitor.reschedule();
    window.state.clear();
    monitor.reschedule();
    expect(timer.stop).toHaveBeenCalled();
    expect(armedDelay()).toBeNull();
  });

  it('falha ao suspender é registrada e a vigilância continua', async () => {
    const window = fakeWindow({ 1: 0 });
    window.suspendTab.mockRejectedValueOnce(new Error('falhou'));
    const { monitor, fire, onError, armedDelay } = setup([window]);
    monitor.reschedule();
    await fire();
    expect(onError).toHaveBeenCalledOnce();
    expect(armedDelay()).toBe(PRESSURE_RECHECK_MS);
  });

  it('falha ao ler a memória é registrada, sem suspender', async () => {
    const window = fakeWindow({ 1: 0 });
    const timer = { start: vi.fn(), stop: vi.fn() };
    const onError = vi.fn();
    const monitor = new MemoryPressureMonitor({
      windows: () => [window],
      memory: () => {
        throw new Error('sem /proc');
      },
      now: () => MINUTE * 10,
      timer,
      onError,
    });
    monitor.reschedule();
    const callback = timer.start.mock.calls[0]?.[0] as () => void;
    callback();
    await flush();
    expect(onError).toHaveBeenCalledOnce();
    expect(window.suspendTab).not.toHaveBeenCalled();
    expect(timer.start).toHaveBeenLastCalledWith(expect.any(Function), PRESSURE_CHECK_MS);
  });

  it('mudanças durante a suspensão esperam ela terminar', async () => {
    let finish: (value: boolean) => void = () => undefined;
    const window = fakeWindow({ 1: 0, 2: 1 });
    window.suspendTab.mockImplementationOnce(
      (id) =>
        new Promise<boolean>((resolve) => {
          window.state.delete(id);
          finish = resolve;
        }),
    );
    const { monitor, fire, timer } = setup([window]);
    monitor.reschedule();
    await fire();
    monitor.reschedule();
    expect(timer.start).toHaveBeenCalledOnce();
    finish(true);
    await flush();
    expect(timer.start).toHaveBeenCalledTimes(2);
  });
});
