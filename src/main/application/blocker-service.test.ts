import { describe, expect, it, vi } from 'vitest';
import { BlockerService } from './blocker-service';
import type { ContentBlocker, Logger } from './ports';

function setup(initialize: () => Promise<void> = () => Promise.resolve()) {
  const blocker: ContentBlocker = {
    initialize: vi.fn(initialize),
    setEnabled: vi.fn(),
    onRequestBlocked: vi.fn(),
    setExemption: vi.fn(),
  };
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  const onChange = vi.fn();
  return { service: new BlockerService(blocker, logger, onChange), blocker, logger, onChange };
}

describe('BlockerService', () => {
  it('fica pronto e liga o bloqueio quando o motor carrega', async () => {
    const { service, blocker, onChange } = setup();
    service.start(true);
    expect(service.snapshot()).toMatchObject({ enabled: true, ready: false, error: null });
    await service.settled();
    expect(service.snapshot()).toMatchObject({ enabled: true, ready: true, error: null });
    expect(blocker.setEnabled).toHaveBeenCalledWith(true);
    expect(onChange).toHaveBeenCalled();
  });

  it('não liga o bloqueio na sessão quando a preferência está desligada', async () => {
    const { service, blocker } = setup();
    service.start(false);
    await service.settled();
    await Promise.resolve();
    expect(blocker.setEnabled).not.toHaveBeenCalled();
  });

  it('informa indisponível e registra o erro quando o motor falha', async () => {
    const { service, logger } = setup(() => Promise.reject(new Error('sem rede')));
    service.start(true);
    await service.settled();
    expect(service.snapshot()).toMatchObject({ enabled: true, ready: false, error: 'sem rede' });
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('só repassa liga/desliga ao motor depois de pronto', async () => {
    const { service, blocker } = setup();
    service.start(true);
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
});
