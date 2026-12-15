import { DEFAULT_VIRTUAL_GAMEPAD } from '../../contracts/virtual-gamepad';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { BlockerService } from './blocker-service';
import type {
  ContentBlocker,
  ExemptionRule,
  Logger,
  PreferencesRepository,
  ProtectionScope,
} from './ports';
import { toggleSiteProtection } from './toggle-site-protection';

function setup(
  options: {
    site?: string | null;
    save?: PreferencesRepository['save'];
    scope?: ProtectionScope;
  } = {},
) {
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  let exemption: ExemptionRule = () => false;
  const engine: ContentBlocker = {
    initialize: () => Promise.resolve({ updatedAt: 0 }),
    setEnabled: vi.fn(),
    onRequestBlocked: vi.fn(),
    update: () => Promise.resolve({ updatedAt: 0 }),
    setExemption: (rule) => (exemption = rule),
  };
  const blocker = new BlockerService(engine, logger, vi.fn());
  let stored: Preferences = DEFAULT_PREFERENCES;
  const repository: PreferencesRepository = {
    load: () => Promise.resolve(stored),
    save: vi.fn(options.save ?? (() => Promise.resolve())),
  };
  const reloadActiveTab = vi.fn();
  const deps = {
    blocker,
    preferences: repository,
    current: () => stored,
    remember: (next: Preferences) => (stored = next),
    scope: options.scope ?? 'normal',
    activeSite: () => (options.site === undefined ? 'example.com' : options.site),
    reloadActiveTab,
    logger,
  };
  return {
    deps,
    blocker,
    repository,
    reloadActiveTab,
    current: () => stored,
    isExempt: (url: string, scope: ProtectionScope = 'normal') => exemption(url, scope),
  };
}

describe('toggleSiteProtection', () => {
  it('libera o site da aba ativa, salva a lista e recarrega a aba', async () => {
    const { deps, blocker, repository, reloadActiveTab, isExempt } = setup();
    await toggleSiteProtection(deps);
    expect(blocker.snapshot().exceptions).toEqual(['example.com']);
    expect(repository.save).toHaveBeenCalledWith({
      version: 30,
      adblockEnabled: true,
      protectionExceptions: ['example.com'],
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
    expect(reloadActiveTab).toHaveBeenCalledOnce();
    expect(isExempt('https://shop.example.com/')).toBe(true);
    expect(isExempt('https://other.org/')).toBe(false);
  });

  it('religa a proteção num site já liberado (CA-05)', async () => {
    const { deps, current, isExempt } = setup();
    await toggleSiteProtection(deps);
    await toggleSiteProtection(deps);
    expect(current().protectionExceptions).toEqual([]);
    expect(isExempt('https://example.com/')).toBe(false);
  });

  it('não faz nada quando a aba não tem site', async () => {
    const { deps, repository, reloadActiveTab } = setup({ site: null });
    await toggleSiteProtection(deps);
    expect(repository.save).not.toHaveBeenCalled();
    expect(reloadActiveTab).not.toHaveBeenCalled();
  });

  it('mantém a exceção na sessão e devolve erro tipado se a gravação falhar', async () => {
    const { deps, isExempt } = setup({ save: () => Promise.reject(new Error('disco cheio')) });
    await expect(toggleSiteProtection(deps)).rejects.toMatchObject({
      code: 'PREFERENCES_WRITE_FAILED',
    });
    expect(isExempt('https://example.com/')).toBe(true);
    expect(deps.logger.error).toHaveBeenCalledOnce();
  });

  describe('numa janela privada (FEAT-004)', () => {
    it('CA-05: libera o site só para janelas privadas e não grava nada', async () => {
      const { deps, blocker, repository, reloadActiveTab, isExempt } = setup({ scope: 'private' });
      await toggleSiteProtection(deps);
      expect(isExempt('https://example.com/', 'private')).toBe(true);
      expect(isExempt('https://example.com/', 'normal')).toBe(false);
      expect(blocker.snapshot('private').exceptions).toEqual(['example.com']);
      expect(blocker.snapshot('normal').exceptions).toEqual([]);
      expect(repository.save).not.toHaveBeenCalled();
      expect(reloadActiveTab).toHaveBeenCalledOnce();
    });

    it('CA-06: religa um site salvo só para janelas privadas', async () => {
      const { deps, repository, current, isExempt } = setup();
      await toggleSiteProtection(deps);
      vi.mocked(repository.save).mockClear();
      await toggleSiteProtection({ ...deps, scope: 'private' });
      expect(isExempt('https://example.com/', 'private')).toBe(false);
      expect(isExempt('https://example.com/', 'normal')).toBe(true);
      expect(current().protectionExceptions).toEqual(['example.com']);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('esquece os ajustes quando a última janela privada fecha', async () => {
      const { deps, blocker, isExempt } = setup({ scope: 'private' });
      await toggleSiteProtection(deps);
      blocker.forgetPrivateOverrides();
      expect(isExempt('https://example.com/', 'private')).toBe(false);
      expect(blocker.snapshot('private').exceptions).toEqual([]);
    });
  });
});
