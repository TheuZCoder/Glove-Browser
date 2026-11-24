import { describe, expect, it, vi } from 'vitest';
import {
  AFTER_ERROR_MS,
  MIN_GAP_MS,
  SuspensionScheduler,
  type OneShotTimer,
  type SuspendableWindow,
} from './suspension-scheduler';

/** Relógio e temporizador falsos: `advance` dispara o temporizador quando chega a hora. */
function fakeClock() {
  let time = 0;
  let armed: { at: number; callback: () => void } | null = null;
  const timer: OneShotTimer = {
    start: vi.fn((callback: () => void, delayMs: number) => {
      armed = { at: time + delayMs, callback };
    }),
    stop: vi.fn(() => {
      armed = null;
    }),
  };
  return {
    timer,
    now: () => time,
    armedAt: () => armed?.at ?? null,
    async advance(ms: number) {
      time += ms;
      const due = armed;
      if (due && due.at <= time) {
        armed = null;
        due.callback();
      }
      await flush();
    },
  };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

/** Uma janela cujo próximo prazo o teste escolhe. */
function fakeWindow(initial: number | null) {
  const state = { next: initial };
  return {
    get next() {
      return state.next;
    },
    suspendInactive: vi.fn<SuspendableWindow['suspendInactive']>(() => {
      state.next = null;
      return Promise.resolve();
    }),
    nextSuspensionAt: vi.fn<SuspendableWindow['nextSuspensionAt']>(() => state.next),
  };
}

function setup(windows: SuspendableWindow[], limit: number | null = 1_000) {
  const clock = fakeClock();
  const onError = vi.fn();
  const scheduler = new SuspensionScheduler({
    windows: () => windows,
    suspendAfterMs: () => limit,
    now: clock.now,
    timer: clock.timer,
    onError,
  });
  return { clock, scheduler, onError };
}

describe('SuspensionScheduler (FEAT-041)', () => {
  it('CA-01: sem aba que possa ser suspensa, nenhum temporizador fica armado', async () => {
    const { clock, scheduler } = setup([fakeWindow(null), fakeWindow(null)]);
    scheduler.reschedule();
    await flush();
    expect(clock.timer.start).not.toHaveBeenCalled();
  });

  it('CA-02: arma um só temporizador para o prazo mais próximo entre as janelas', async () => {
    const early = fakeWindow(5_000);
    const late = fakeWindow(9_000);
    // A aba da outra janela ainda não venceu: continua lá.
    late.suspendInactive.mockResolvedValue(undefined);
    const { clock, scheduler } = setup([late, early]);
    scheduler.reschedule();
    await flush();
    expect(clock.armedAt()).toBe(5_000);

    await clock.advance(4_999);
    expect(early.suspendInactive).not.toHaveBeenCalled();
    await clock.advance(1);
    expect(early.suspendInactive).toHaveBeenCalledWith(1_000);
    expect(late.suspendInactive).toHaveBeenCalledWith(1_000);
    // Depois, só o prazo que sobrou.
    expect(clock.armedAt()).toBe(9_000);
  });

  it('junta várias mudanças seguidas numa conta só', async () => {
    const window = fakeWindow(5_000);
    const { clock, scheduler } = setup([window]);
    for (let i = 0; i < 10; i += 1) scheduler.reschedule();
    await flush();
    expect(window.nextSuspensionAt).toHaveBeenCalledOnce();
    expect(clock.timer.start).toHaveBeenCalledOnce();
  });

  it('não rearma quando o prazo não muda', async () => {
    const { clock, scheduler } = setup([fakeWindow(5_000)]);
    scheduler.reschedule();
    await flush();
    scheduler.reschedule();
    await flush();
    expect(clock.timer.start).toHaveBeenCalledOnce();
  });

  it('CA-03: perfil Desempenho para o temporizador', async () => {
    const window = fakeWindow(5_000);
    let limit: number | null = 1_000;
    const clock = fakeClock();
    const scheduler = new SuspensionScheduler({
      windows: () => [window],
      suspendAfterMs: () => limit,
      now: clock.now,
      timer: clock.timer,
      onError: vi.fn(),
    });
    scheduler.reschedule();
    await flush();
    expect(clock.armedAt()).toBe(5_000);

    limit = null;
    window.nextSuspensionAt.mockImplementation((value) => (value === null ? null : 5_000));
    scheduler.reschedule();
    await flush();
    expect(clock.armedAt()).toBeNull();
  });

  it('uma aba que continua vencida não vira laço: espera no mínimo um segundo', async () => {
    const stuck = fakeWindow(0);
    stuck.suspendInactive.mockResolvedValue(undefined);
    const { clock, scheduler } = setup([stuck]);
    scheduler.reschedule();
    await flush();
    await clock.advance(0);
    expect(stuck.suspendInactive).toHaveBeenCalledOnce();
    expect(clock.armedAt()).toBe(MIN_GAP_MS);
  });

  it('depois de uma falha, registra e só tenta de novo um minuto depois', async () => {
    const broken = fakeWindow(0);
    const failure = new Error('falhou');
    broken.suspendInactive.mockRejectedValue(failure);
    const { clock, scheduler, onError } = setup([broken]);
    scheduler.reschedule();
    await flush();
    await clock.advance(0);
    expect(onError).toHaveBeenCalledWith(failure);
    expect(clock.armedAt()).toBe(AFTER_ERROR_MS);
  });
});
