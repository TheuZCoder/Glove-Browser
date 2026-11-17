import { describe, expect, it, vi } from 'vitest';
import { FILTER_UPDATE_INTERVAL_MS } from '../domain/blocker/filter-updates';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { BlockerService } from './blocker-service';
import type { ContentBlocker, Logger, PreferencesRepository } from './ports';
import { setFilterUpdates } from './set-filter-updates';

async function setup(filterUpdatesEnabled: boolean) {
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  const engine = {
    initialize: vi.fn(() => Promise.resolve({ updatedAt: 0 })),
    update: vi.fn(() => Promise.resolve({ updatedAt: FILTER_UPDATE_INTERVAL_MS })),
    setEnabled: vi.fn(),
    onRequestBlocked: vi.fn(),
    setExemption: vi.fn(),
  } satisfies ContentBlocker;
  const blocker = new BlockerService(engine, logger, vi.fn());
  blocker.start({ enabled: true, exceptions: [], filterUpdatesEnabled });
  await blocker.settled();
  let stored: Preferences = { ...DEFAULT_PREFERENCES, filterUpdatesEnabled };
  const repository: PreferencesRepository = {
    load: () => Promise.resolve(stored),
    save: vi.fn(() => Promise.resolve()),
  };
  const deps = {
    blocker,
    preferences: repository,
    current: () => stored,
    remember: (next: Preferences) => (stored = next),
    now: () => FILTER_UPDATE_INTERVAL_MS,
    logger,
  };
  return { deps, blocker, engine, current: () => stored };
}

describe('setFilterUpdates', () => {
  it('desligar salva a escolha e não baixa nada', async () => {
    const { deps, blocker, engine, current } = await setup(true);
    await setFilterUpdates(deps, false);
    expect(current().filterUpdatesEnabled).toBe(false);
    expect(blocker.snapshot().filters.updatesEnabled).toBe(false);
    expect(engine.update).not.toHaveBeenCalled();
  });

  it('ligar salva a escolha e já atualiza listas vencidas', async () => {
    const { deps, engine, current } = await setup(false);
    await setFilterUpdates(deps, true);
    expect(current().filterUpdatesEnabled).toBe(true);
    expect(engine.update).toHaveBeenCalledOnce();
  });
});
