import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ClearOnExitSettings } from '../../contracts/clear-on-exit';
import { ExitCleanup } from './exit-cleanup';

function setup(settings: ClearOnExitSettings, clear?: () => Promise<void>) {
  const cleaner = { clearAllExcept: vi.fn(clear ?? (() => Promise.resolve())) };
  const closeStorage = vi.fn();
  const logger = { warn: vi.fn(), error: vi.fn() };
  const cleanup = new ExitCleanup({
    settings: () => settings,
    cleaner,
    closeStorage,
    logger,
    timeoutMs: 1_000,
  });
  return { cleanup, cleaner, closeStorage, logger };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('ExitCleanup', () => {
  it('desligado: sai na hora, fecha os bancos e não limpa nada', () => {
    const { cleanup, cleaner, closeStorage } = setup({ enabled: false, keepSites: [] });
    expect(cleanup.beforeExit()).toBeNull();
    expect(cleaner.clearAllExcept).not.toHaveBeenCalled();
    expect(closeStorage).toHaveBeenCalledOnce();
  });

  it('ligado: a saída espera a limpeza, com os sites mantidos, e os bancos fecham depois', async () => {
    const { cleanup, cleaner, closeStorage } = setup({ enabled: true, keepSites: ['a.com'] });
    const waiting = cleanup.beforeExit();
    expect(waiting).not.toBeNull();
    expect(cleaner.clearAllExcept).toHaveBeenCalledWith(['a.com']);
    // O histórico ainda serve à limpeza (origens conhecidas dos sites mantidos).
    expect(closeStorage).not.toHaveBeenCalled();
    await waiting;
    expect(cleanup.beforeExit()).toBeNull();
    expect(closeStorage).toHaveBeenCalledOnce();
    expect(cleaner.clearAllExcept).toHaveBeenCalledOnce();
  });

  it('um segundo pedido de saída durante a limpeza espera a mesma limpeza', async () => {
    let finish: () => void = () => undefined;
    const { cleanup, cleaner } = setup(
      { enabled: true, keepSites: [] },
      () =>
        new Promise((done) => {
          finish = done;
        }),
    );
    const first = cleanup.beforeExit();
    const second = cleanup.beforeExit();
    expect(second).toBe(first);
    finish();
    await first;
    expect(cleaner.clearAllExcept).toHaveBeenCalledOnce();
  });

  it('falha na limpeza: registra o erro e deixa sair', async () => {
    const { cleanup, closeStorage, logger } = setup({ enabled: true, keepSites: [] }, () =>
      Promise.reject(new Error('disco')),
    );
    await cleanup.beforeExit();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(cleanup.beforeExit()).toBeNull();
    expect(closeStorage).toHaveBeenCalledOnce();
  });

  it('limpeza que não termina: desiste no prazo e deixa sair', async () => {
    vi.useFakeTimers();
    const { cleanup, logger } = setup(
      { enabled: true, keepSites: [] },
      () => new Promise<void>(() => undefined),
    );
    const waiting = cleanup.beforeExit();
    await vi.advanceTimersByTimeAsync(1_000);
    await waiting;
    expect(logger.warn).toHaveBeenCalledOnce();
    expect(cleanup.beforeExit()).toBeNull();
  });
});
