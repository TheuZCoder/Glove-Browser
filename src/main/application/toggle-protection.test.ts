import { DEFAULT_VIRTUAL_GAMEPAD } from '../../contracts/virtual-gamepad';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { BlockerService } from './blocker-service';
import type { Logger, PreferencesRepository } from './ports';
import { toggleProtection } from './toggle-protection';

function setup(save: PreferencesRepository['save'] = () => Promise.resolve()) {
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  const blocker = new BlockerService(
    {
      initialize: () => Promise.resolve({ updatedAt: 0 }),
      setEnabled: vi.fn(),
      onRequestBlocked: vi.fn(),
      update: () => Promise.resolve({ updatedAt: 0 }),
      setExemption: vi.fn(),
    },
    logger,
    vi.fn(),
  );
  let stored: Preferences = DEFAULT_PREFERENCES;
  const repository: PreferencesRepository = {
    load: () => Promise.resolve(stored),
    save: vi.fn(save),
  };
  const reloadActiveTab = vi.fn();
  const deps = {
    blocker,
    preferences: repository,
    current: () => stored,
    remember: (next: Preferences) => (stored = next),
    reloadActiveTab,
    logger,
  };
  return { deps, blocker, repository, reloadActiveTab, current: () => stored };
}

describe('toggleProtection', () => {
  it('inverte o bloqueio, salva a preferência e recarrega a aba ativa', async () => {
    const { deps, blocker, repository, reloadActiveTab, current } = setup();
    await toggleProtection(deps);
    expect(blocker.snapshot().enabled).toBe(false);
    expect(repository.save).toHaveBeenCalledWith({
      version: 30,
      adblockEnabled: false,
      protectionExceptions: [],
      filterUpdatesEnabled: true,
      blockThirdPartyCookies: true,
      sitePermissions: {},
      resourceProfile: 'balanced',
      searchEngine: null,
      askDownloadLocation: true,
      restoreSession: false,
      autoUpdate: true,
      siteZoom: {},
      proxy: { server: null, normalWindows: true, privateWindows: true },
      secureDns: { mode: 'system' },
      clearOnExit: { enabled: false, keepSites: [] },
      cpuUnlimitedSites: [],
      learnedFingerprinters: [],
      quarantineExternalLinks: true,
      vaultSites: [],
      appearance: 'dark',
      forceDarkPages: false,
      batterySaver: true,
      scriptsOffSites: [],
      spellcheck: false,
      lessMotion: false,
      forgetSitesAfter: 90,
      autoMiniPlayer: true,
      searchShortcuts: [],
      archiveIdleTabsAfter: null,
      virtualGamepadSites: [],
      virtualGamepad: DEFAULT_VIRTUAL_GAMEPAD,
      bookmarksBar: false,
      udpSites: [],
    });
    expect(current().adblockEnabled).toBe(false);
    expect(reloadActiveTab).toHaveBeenCalledOnce();
  });

  it('devolve erro tipado se a gravação falhar, mantendo o novo estado na sessão', async () => {
    const { deps, blocker } = setup(() => Promise.reject(new Error('disco cheio')));
    await expect(toggleProtection(deps)).rejects.toMatchObject({
      code: 'PREFERENCES_WRITE_FAILED',
    });
    expect(blocker.snapshot().enabled).toBe(false);
    expect(deps.logger.error).toHaveBeenCalledOnce();
  });
});
