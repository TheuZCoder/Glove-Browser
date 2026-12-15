import { DEFAULT_VIRTUAL_GAMEPAD } from '../../../contracts/virtual-gamepad';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../application/ports';
import { DEFAULT_PREFERENCES } from '../../domain/preferences';
import { JsonPreferencesRepository } from './json-preferences-repository';

describe('JsonPreferencesRepository', () => {
  let directory: string;
  let filePath: string;
  let logger: Logger;

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'glove-prefs-'));
    filePath = join(directory, 'preferences.json');
    logger = { warn: vi.fn(), error: vi.fn() };
  });

  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('usa o padrão sem registrar erro na primeira execução', async () => {
    const repository = new JsonPreferencesRepository(filePath, logger);
    await expect(repository.load()).resolves.toEqual(DEFAULT_PREFERENCES);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('grava e lê de volta, com os sites liberados, sem deixar arquivo temporário (CA-04)', async () => {
    const saved = {
      version: 30,
      adblockEnabled: false,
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
      proxy: {
        server: { kind: 'socks5', host: '127.0.0.1', port: 9050 },
        normalWindows: true,
        privateWindows: false,
      },
      secureDns: { mode: 'custom', template: 'https://dns.exemplo.net/dns-query' },
      clearOnExit: { enabled: true, keepSites: ['exemplo.com'] },
      cpuUnlimitedSites: ['jogo.exemplo.com'],
      learnedFingerprinters: [],
      quarantineExternalLinks: true,
      vaultSites: [],
      appearance: 'light',
      forceDarkPages: true,
      batterySaver: true,
      scriptsOffSites: ['noticias.exemplo.com'],
      spellcheck: false,
      lessMotion: false,
      forgetSitesAfter: 90,
      autoMiniPlayer: false,
      searchShortcuts: [],
      archiveIdleTabsAfter: 30,
      virtualGamepadSites: [],
      virtualGamepad: DEFAULT_VIRTUAL_GAMEPAD,
      bookmarksBar: true,
      udpSites: ['discord.com'],
    } as const;
    const repository = new JsonPreferencesRepository(filePath, logger);
    await repository.save(saved);
    await expect(new JsonPreferencesRepository(filePath, logger).load()).resolves.toEqual(saved);
    expect(await fs.readdir(directory)).toEqual(['preferences.json']);
  });

  it('migra o arquivo do MVP 0.1', async () => {
    await fs.writeFile(filePath, JSON.stringify({ adblockEnabled: false }));
    const repository = new JsonPreferencesRepository(filePath, logger);
    await expect(repository.load()).resolves.toEqual({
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
  });

  it('registra aviso e usa o padrão quando o JSON está corrompido', async () => {
    await fs.writeFile(filePath, '{ corrompido');
    const repository = new JsonPreferencesRepository(filePath, logger);
    await expect(repository.load()).resolves.toEqual(DEFAULT_PREFERENCES);
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('sem conseguir ler o arquivo, registra o erro e usa o padrão', async () => {
    await fs.mkdir(filePath);
    await expect(new JsonPreferencesRepository(filePath, logger).load()).resolves.toEqual(
      DEFAULT_PREFERENCES,
    );
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
