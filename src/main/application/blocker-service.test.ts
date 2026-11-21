import { afterEach, describe, expect, it, vi } from 'vitest';
import { FILTER_UPDATE_INTERVAL_MS } from '../domain/blocker/filter-updates';
import { BlockerService, NAVIGATION_WAIT_MS, type BlockerStartOptions } from './blocker-service';
import type { ContentBlocker, FilterLists, Logger } from './ports';

const LOADED_AT = Date.UTC(2026, 10, 16);
const STALE = LOADED_AT + FILTER_UPDATE_INTERVAL_MS;
const DEFAULTS: BlockerStartOptions = { enabled: true, exceptions: [], filterUpdatesEnabled: true };

function setup(
  initialize: ContentBlocker['initialize'] = () => Promise.resolve({ updatedAt: LOADED_AT }),
  update: ContentBlocker['update'] = () => Promise.resolve({ updatedAt: STALE }),
) {
  const blocker = {
    initialize: vi.fn(initialize),
    update: vi.fn(update),
    setEnabled: vi.fn(),
    onRequestBlocked: vi.fn(),
    setExemption: vi.fn(),
  } satisfies ContentBlocker;
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  const onChange = vi.fn();
  const service = new BlockerService(blocker, logger, onChange);
  const start = (options: Partial<BlockerStartOptions> = {}) => {
    service.start({ ...DEFAULTS, ...options });
  };
  return { service, start, blocker, logger, onChange };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('BlockerService', () => {
  it('fica pronto e liga o bloqueio quando o motor carrega', async () => {
    const { service, start, blocker, onChange } = setup();
    start();
    expect(service.snapshot()).toMatchObject({ enabled: true, ready: false, error: null });
    await service.settled();
    expect(service.snapshot()).toMatchObject({
      enabled: true,
      ready: true,
      error: null,
      filters: { updatedAt: '2026-11-16T00:00:00.000Z', updatesEnabled: true, updateFailed: false },
    });
    expect(blocker.setEnabled).toHaveBeenCalledWith(true);
    expect(onChange).toHaveBeenCalled();
  });

  it('não liga o bloqueio na sessão quando a preferência está desligada', async () => {
    const { service, start, blocker } = setup();
    start({ enabled: false });
    await service.settled();
    await Promise.resolve();
    expect(blocker.setEnabled).not.toHaveBeenCalled();
  });

  it('informa indisponível e registra o erro quando o motor falha', async () => {
    const { service, start, logger } = setup(() => Promise.reject(new Error('sem rede')));
    start();
    await service.settled();
    expect(service.snapshot()).toMatchObject({ enabled: true, ready: false, error: 'sem rede' });
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('diz se a proteção vale num endereço: ligada e sem exceção do site (FEAT-018)', () => {
    const { service, start } = setup();
    start({ exceptions: ['liberado.com'] });
    expect(service.protects('https://loja.example/', 'normal')).toBe(true);
    expect(service.protects('https://www.liberado.com/', 'normal')).toBe(false);
    service.setEnabled(false);
    expect(service.protects('https://loja.example/', 'normal')).toBe(false);
  });

  it('só repassa liga/desliga ao motor depois de pronto', async () => {
    const { service, start, blocker } = setup();
    start();
    service.setEnabled(false);
    expect(blocker.setEnabled).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    service.setEnabled(true);
    expect(blocker.setEnabled).toHaveBeenLastCalledWith(true);
  });

  it('acumula bloqueios da sessão por categoria', () => {
    const { service } = setup();
    service.recordBlocked('ads');
    service.recordBlocked('trackers');
    service.recordBlocked('trackers');
    expect(service.snapshot().sessionBlocked).toEqual({ ads: 1, trackers: 2 });
  });

  it('CA-06: a navegação não espera para sempre por um motor que não carrega', async () => {
    vi.useFakeTimers();
    const { service, start } = setup(() => new Promise<FilterLists>(() => undefined));
    start();
    let released = false;
    void service.settled().then(() => (released = true));
    await vi.advanceTimersByTimeAsync(NAVIGATION_WAIT_MS - 1);
    expect(released).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(released).toBe(true);
    expect(service.snapshot()).toMatchObject({ ready: false, error: null });
  });

  describe('listas de filtros (FEAT-003)', () => {
    it('CA-04: só permite baixar na carga se a atualização estiver ligada', async () => {
      const { service, start, blocker } = setup();
      start({ filterUpdatesEnabled: false });
      await service.settled();
      expect(blocker.initialize).toHaveBeenCalledWith({ allowDownload: false });
      await service.updateFiltersIfDue(STALE);
      expect(blocker.update).not.toHaveBeenCalled();
    });

    it('CA-02: troca as listas vencidas e mantém o liga/desliga atual', async () => {
      const { service, start, blocker } = setup();
      start();
      await service.settled();
      service.setEnabled(false);
      await service.updateFiltersIfDue(STALE);
      expect(blocker.update).toHaveBeenCalledOnce();
      expect(blocker.setEnabled).toHaveBeenLastCalledWith(false);
      expect(service.snapshot().filters).toMatchObject({
        updatedAt: new Date(STALE).toISOString(),
        updateFailed: false,
      });
    });

    it('não atualiza listas recentes, nem antes de o motor carregar', async () => {
      const { service, start, blocker } = setup();
      await service.updateFiltersIfDue(STALE);
      start();
      await service.settled();
      await service.updateFiltersIfDue(STALE - 1);
      expect(blocker.update).not.toHaveBeenCalled();
    });

    it('não roda duas atualizações ao mesmo tempo', async () => {
      const { service, start, blocker } = setup();
      start();
      await service.settled();
      await Promise.all([service.updateFiltersIfDue(STALE), service.updateFiltersIfDue(STALE)]);
      expect(blocker.update).toHaveBeenCalledOnce();
    });

    it('CA-03: se a atualização falha, mantém as listas e informa a falha', async () => {
      const { service, start, logger } = setup(undefined, () => Promise.reject(new Error('rede')));
      start();
      await service.settled();
      await service.updateFiltersIfDue(STALE);
      expect(service.snapshot()).toMatchObject({
        ready: true,
        filters: { updatedAt: '2026-11-16T00:00:00.000Z', updateFailed: true },
      });
      expect(logger.error).toHaveBeenCalledOnce();
    });

    it('ligar a atualização carrega o motor que estava sem listas', async () => {
      const initialize = vi
        .fn<ContentBlocker['initialize']>()
        .mockRejectedValueOnce(new Error('sem listas'))
        .mockResolvedValueOnce({ updatedAt: LOADED_AT });
      const { service, start } = setup(initialize);
      start({ filterUpdatesEnabled: false });
      await service.settled();
      expect(service.snapshot()).toMatchObject({ ready: false, error: 'sem listas' });
      service.setFilterUpdates(true);
      await service.settled();
      expect(initialize).toHaveBeenLastCalledWith({ allowDownload: true });
      expect(service.snapshot()).toMatchObject({ ready: true, error: null });
    });
  });
});
