import { DEFAULT_VIRTUAL_GAMEPAD } from '../../contracts/virtual-gamepad';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parsePreferences } from './preferences';

const CURRENT = {
  version: 30,
  adblockEnabled: false,
  protectionExceptions: ['a.com'],
  filterUpdatesEnabled: false,
  blockThirdPartyCookies: false,
  sitePermissions: { 'a.com': { camera: 'allow' } },
  resourceProfile: 'economy',
  searchEngine: 'mojeek',
  askDownloadLocation: false,
  siteZoom: { 'a.com': 1.25 },
  restoreSession: true,
  autoUpdate: false,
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
  udpSites: [],
  virtualGamepad: DEFAULT_VIRTUAL_GAMEPAD,
  bookmarksBar: false,
};

/** Arquivo antigo migrado: o que veio dele, mais o padrão dos campos novos. */
const MIGRATED = {
  ...CURRENT,
  askDownloadLocation: true,
  siteZoom: {},
  restoreSession: false,
  autoUpdate: true,
};

describe('parsePreferences', () => {
  const proxy = {
    server: { kind: 'socks5', host: '127.0.0.1', port: 9050 },
    normalWindows: false,
    privateWindows: true,
  };

  it('guarda os sites sem JavaScript e migra a versão 20 sem nenhum (FEAT-093)', () => {
    const sites = ['b.com', 'a.com'];
    expect(
      parsePreferences({ ...CURRENT, scriptsOffSites: sites }).preferences.scriptsOffSites,
    ).toEqual(['a.com', 'b.com']);
    expect(
      parsePreferences({ ...CURRENT, version: 20, scriptsOffSites: sites, spellcheck: false }),
    ).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, scriptsOffSites: 'a.com' }).status).toBe('invalid');
  });

  it('guarda a barra de favoritos e migra a versão 28 com ela desligada (FEAT-162, CA-01)', () => {
    expect(parsePreferences({ ...CURRENT, bookmarksBar: true }).preferences.bookmarksBar).toBe(
      true,
    );
    expect(parsePreferences({ ...CURRENT, version: 28, bookmarksBar: true })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(DEFAULT_PREFERENCES.bookmarksBar).toBe(false);
    expect(parsePreferences({ ...CURRENT, bookmarksBar: 'sim' }).status).toBe('invalid');
  });

  it('guarda os sites com UDP e migra a versão 29 sem nenhum (FEAT-163)', () => {
    const sites = ['meet.google.com', 'discord.com'];
    expect(parsePreferences({ ...CURRENT, udpSites: sites }).preferences.udpSites).toEqual([
      'discord.com',
      'meet.google.com',
    ]);
    expect(parsePreferences({ ...CURRENT, version: 29, udpSites: sites })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, udpSites: 'discord.com' }).status).toBe('invalid');
  });

  it('guarda o menos animações e migra a versão 22 com ele desligado (FEAT-107)', () => {
    expect(parsePreferences({ ...CURRENT, lessMotion: true }).preferences.lessMotion).toBe(true);
    expect(parsePreferences({ ...CURRENT, version: 22, lessMotion: true })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, lessMotion: 'sim' }).status).toBe('invalid');
  });

  it('guarda os atalhos de busca e migra a versão 24 sem nenhum (FEAT-117)', () => {
    const dic = { keyword: 'dic', name: 'Dicio', url: 'https://www.dicio.com.br/?q=%s' };
    expect(
      parsePreferences({ ...CURRENT, searchShortcuts: [dic, { keyword: 'x y' }] }).preferences
        .searchShortcuts,
    ).toEqual([dic]);
    expect(parsePreferences({ ...CURRENT, version: 24, searchShortcuts: [dic] })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, searchShortcuts: 'w' }).status).toBe('invalid');
  });

  it('guarda o prazo da faxina e migra a versão 23 com 90 dias (FEAT-108)', () => {
    expect(
      parsePreferences({ ...CURRENT, forgetSitesAfter: null }).preferences.forgetSitesAfter,
    ).toBe(null);
    expect(parsePreferences({ ...CURRENT, version: 23, forgetSitesAfter: 7 })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, forgetSitesAfter: 15 }).status).toBe('invalid');
  });

  it('guarda o prazo das abas paradas e migra a versão 26 desligado (FEAT-135)', () => {
    expect(
      parsePreferences({ ...CURRENT, archiveIdleTabsAfter: 7 }).preferences.archiveIdleTabsAfter,
    ).toBe(7);
    expect(parsePreferences({ ...CURRENT, version: 26, archiveIdleTabsAfter: 7 })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, archiveIdleTabsAfter: 3 }).status).toBe('invalid');
  });

  it('guarda o modo mini automático e migra a versão 24 com ele ligado (FEAT-125)', () => {
    const off = { ...CURRENT, autoMiniPlayer: false };
    expect(parsePreferences(off).preferences.autoMiniPlayer).toBe(false);
    expect(parsePreferences({ ...off, version: 24 })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, autoMiniPlayer: 'sim' }).status).toBe('invalid');
  });

  it('guarda o corretor ortográfico e migra a versão 21 com ele desligado (FEAT-099)', () => {
    expect(parsePreferences({ ...CURRENT, spellcheck: true }).preferences.spellcheck).toBe(true);
    expect(parsePreferences({ ...CURRENT, version: 21, spellcheck: true })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    expect(parsePreferences({ ...CURRENT, spellcheck: 'sim' }).status).toBe('invalid');
  });

  it('guarda a economia na bateria e migra a versão 19 com ela ligada (FEAT-080)', () => {
    expect(parsePreferences({ ...CURRENT, batterySaver: false }).preferences.batterySaver).toBe(
      false,
    );
    expect(parsePreferences({ ...CURRENT, version: 19, batterySaver: false })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, batterySaver: true },
    });
    expect(parsePreferences({ ...CURRENT, batterySaver: 'sim' }).status).toBe('invalid');
  });

  it('guarda a aparência e migra a versão 18 escura e sem forçar sites (FEAT-065, CA-07)', () => {
    const chosen = { appearance: 'light', forceDarkPages: true };
    expect(parsePreferences({ ...CURRENT, ...chosen })).toEqual({
      status: 'valid',
      preferences: { ...CURRENT, ...chosen },
    });
    expect(parsePreferences({ ...CURRENT, version: 18, ...chosen })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, appearance: 'dark', forceDarkPages: false },
    });
    expect(parsePreferences({ ...CURRENT, appearance: 'sepia' }).status).toBe('invalid');
    expect(parsePreferences({ ...CURRENT, forceDarkPages: 'sim' }).status).toBe('invalid');
  });

  it('guarda os sites liberados do limite de CPU e migra a versão 14 sem nenhum (FEAT-053)', () => {
    const cpuUnlimitedSites = ['jogo.com', 'a.com'];
    expect(
      parsePreferences({ ...CURRENT, cpuUnlimitedSites }).preferences.cpuUnlimitedSites,
    ).toEqual(['a.com', 'jogo.com']);
    expect(parsePreferences({ ...CURRENT, version: 14, cpuUnlimitedSites })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, cpuUnlimitedSites: [] },
    });
    expect(parsePreferences({ ...CURRENT, cpuUnlimitedSites: 'x' }).status).toBe('invalid');
  });

  it('guarda o limpar ao sair e migra a versão 13 sem limpar (FEAT-046)', () => {
    const clearOnExit = { enabled: true, keepSites: ['a.com', 'b.org'] };
    expect(parsePreferences({ ...CURRENT, clearOnExit })).toEqual({
      status: 'valid',
      preferences: { ...CURRENT, clearOnExit },
    });
    expect(parsePreferences({ ...CURRENT, version: 13, clearOnExit })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
    // Valor estragado vira desligado, sem derrubar as outras preferências.
    expect(parsePreferences({ ...CURRENT, clearOnExit: 'sim' })).toEqual({
      status: 'valid',
      preferences: CURRENT,
    });
    expect(
      parsePreferences({ ...CURRENT, clearOnExit: { enabled: true, keepSites: ['a.com', 7, ''] } })
        .preferences.clearOnExit,
    ).toEqual({ enabled: true, keepSites: ['a.com'] });
  });

  it('guarda o DNS sobre HTTPS e migra a versão 12 no DNS do sistema (FEAT-040, CA-05)', () => {
    const secureDns = { mode: 'provider', provider: 'quad9' };
    expect(parsePreferences({ ...CURRENT, secureDns })).toEqual({
      status: 'valid',
      preferences: { ...CURRENT, secureDns },
    });
    expect(parsePreferences({ ...CURRENT, version: 12, secureDns })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
  });

  it('guarda o proxy e migra a versão 11 sem proxy (FEAT-033, CA-06, CA-08)', () => {
    expect(parsePreferences({ ...CURRENT, proxy })).toEqual({
      status: 'valid',
      preferences: { ...CURRENT, proxy },
    });
    expect(parsePreferences({ ...CURRENT, version: 11, proxy })).toEqual({
      status: 'migrated',
      preferences: CURRENT,
    });
  });

  it('proxy estragado volta a "sem proxy" sem perder o resto', () => {
    expect(
      parsePreferences({ ...CURRENT, proxy: { ...proxy, server: { kind: 'http', host: 'a b' } } }),
    ).toEqual({ status: 'valid', preferences: CURRENT });
  });

  it('migra a versão 10 atualizando sozinho (FEAT-027)', () => {
    expect(parsePreferences({ ...CURRENT, version: 10, autoUpdate: undefined })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, autoUpdate: true },
    });
  });

  it('migra a versão 9 sem restaurar a sessão (FEAT-024)', () => {
    expect(parsePreferences({ ...CURRENT, version: 9, restoreSession: undefined })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, restoreSession: false, autoUpdate: true },
    });
  });

  it('migra a versão 8 sem zoom guardado e descarta zoom inválido na 9 (FEAT-022)', () => {
    expect(parsePreferences({ ...CURRENT, version: 8, siteZoom: undefined })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, siteZoom: {}, restoreSession: false, autoUpdate: true },
    });
    expect(parsePreferences({ ...CURRENT, siteZoom: { 'a.com': 7 } }).preferences.siteZoom).toEqual(
      {},
    );
  });

  it('devolve os campos na ordem do padrão, que é a do arquivo salvo', () => {
    const { preferences } = parsePreferences({ adblockEnabled: false });
    expect(Object.keys(preferences)).toEqual(Object.keys(DEFAULT_PREFERENCES));
  });

  it('aceita a versão atual', () => {
    expect(parsePreferences(CURRENT)).toEqual({ status: 'valid', preferences: CURRENT });
  });

  it('descarta sites inválidos da lista de exceções', () => {
    expect(
      parsePreferences({
        ...CURRENT,
        protectionExceptions: ['a.com', 42, 'https://b.com/x', 'a.com'],
      }).preferences.protectionExceptions,
    ).toEqual(['a.com']);
  });

  it.each([{ adblockEnabled: false }, { version: 1, adblockEnabled: false }])(
    'migra as versões 0 e 1 sem perder a escolha: %o',
    (raw) => {
      expect(parsePreferences(raw)).toEqual({
        status: 'migrated',
        preferences: { ...DEFAULT_PREFERENCES, adblockEnabled: false },
      });
    },
  );

  it('migra a versão 2 mantendo os sites liberados', () => {
    expect(
      parsePreferences({ version: 2, adblockEnabled: false, protectionExceptions: ['a.com'] }),
    ).toEqual({
      status: 'migrated',
      preferences: {
        ...MIGRATED,
        filterUpdatesEnabled: true,
        blockThirdPartyCookies: true,
        sitePermissions: {},
        resourceProfile: 'balanced',
        searchEngine: null,
      },
    });
  });

  it('migra a versão 3 mantendo a escolha sobre as listas', () => {
    const version3 = {
      version: 3,
      adblockEnabled: false,
      protectionExceptions: ['a.com'],
      filterUpdatesEnabled: false,
    };
    expect(parsePreferences(version3)).toEqual({
      status: 'migrated',
      preferences: {
        ...MIGRATED,
        blockThirdPartyCookies: true,
        sitePermissions: {},
        resourceProfile: 'balanced',
        searchEngine: null,
      },
    });
  });

  it('migra a versão 4 sem permissões lembradas e descarta as inválidas da versão 5', () => {
    // Um arquivo da versão 4 não tinha o campo; se tiver, é ignorado.
    expect(parsePreferences({ ...CURRENT, version: 4 })).toEqual({
      status: 'migrated',
      preferences: {
        ...MIGRATED,
        sitePermissions: {},
        resourceProfile: 'balanced',
        searchEngine: null,
      },
    });
    expect(
      parsePreferences({ ...CURRENT, sitePermissions: { 'a.com': { camera: 'talvez' } } })
        .preferences.sitePermissions,
    ).toEqual({});
  });

  it('migra a versão 6 sem buscador escolhido e aceita `null` na versão 7', () => {
    expect(parsePreferences({ ...CURRENT, version: 6 })).toEqual({
      status: 'migrated',
      preferences: { ...MIGRATED, searchEngine: null },
    });
    expect(parsePreferences({ ...CURRENT, searchEngine: null }).status).toBe('valid');
  });

  it('migra a versão 7 perguntando onde salvar os downloads', () => {
    expect(parsePreferences({ ...CURRENT, version: 7 })).toEqual({
      status: 'migrated',
      preferences: MIGRATED,
    });
  });

  it('migra a versão 5 para o perfil de recursos padrão', () => {
    expect(parsePreferences({ ...CURRENT, version: 5 })).toEqual({
      status: 'migrated',
      preferences: { ...MIGRATED, resourceProfile: 'balanced', searchEngine: null },
    });
  });

  it.each([
    null,
    [],
    'texto',
    { adblockEnabled: 'sim' },
    { version: 99, adblockEnabled: true },
    { version: '5', adblockEnabled: true },
    { version: 2, adblockEnabled: true },
    { ...CURRENT, protectionExceptions: 'a.com' },
    { ...CURRENT, filterUpdatesEnabled: undefined },
    { ...CURRENT, blockThirdPartyCookies: 'sim' },
    { ...CURRENT, resourceProfile: 'turbo' },
    { ...CURRENT, searchEngine: 'bing' },
    { ...CURRENT, askDownloadLocation: 'sim' },
    { ...CURRENT, restoreSession: 'sim' },
    { ...CURRENT, autoUpdate: 'sim' },
    { ...CURRENT, searchEngine: 'toString' },
  ])('volta ao padrão quando o conteúdo é inválido: %o', (raw) => {
    expect(parsePreferences(raw)).toEqual({
      status: 'invalid',
      preferences: DEFAULT_PREFERENCES,
    });
  });
});
