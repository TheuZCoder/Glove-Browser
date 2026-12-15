import { DEFAULT_VIRTUAL_GAMEPAD } from '../../../contracts/virtual-gamepad';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../application/ports';
import { DEFAULT_PREFERENCES, type Preferences } from '../../domain/preferences';
import { JsonPreferencesRepository } from './json-preferences-repository';
import { JsonSessionRepository } from './json-session-repository';
import { SqliteBookmarkRepository } from './sqlite-bookmark-repository';
import { SqliteHistoryRepository } from './sqlite-history-repository';

// Fase 7, item 6. Os arquivos em tests/fixtures/migrations são o disco de quem usou cada versão
// do Glove, montados a partir do histórico do git. Eles não mudam: se um destes testes falhar,
// a mudança nova esqueceu de migrar dados de alguém.

const FIXTURES = resolve(__dirname, '../../../../tests/fixtures/migrations');
const NOW = Date.UTC(2026, 10, 26, 12);

/** Os valores que os arquivos de teste guardam, diferentes do padrão. */
const SAVED: Omit<Preferences, 'version'> = {
  adblockEnabled: false,
  protectionExceptions: ['banco.com.br', 'exemplo.com'],
  filterUpdatesEnabled: false,
  blockThirdPartyCookies: false,
  sitePermissions: {
    'meet.exemplo.com': { camera: 'allow', microphone: 'allow' },
    'spam.test': { notifications: 'block' },
  },
  resourceProfile: 'economy',
  searchEngine: 'mojeek',
  askDownloadLocation: false,
  siteZoom: { 'exemplo.com': 1.5 },
  restoreSession: true,
  autoUpdate: false,
  proxy: {
    server: { kind: 'socks5', host: '127.0.0.1', port: 9050 },
    normalWindows: true,
    privateWindows: false,
  },
  secureDns: { mode: 'provider', provider: 'quad9' },
  clearOnExit: { enabled: true, keepSites: ['banco.com.br'] },
  // Ainda sem arquivo de teste salvo nesta versão: só confere que entra com o padrão.
  cpuUnlimitedSites: [],
  learnedFingerprinters: [],
  quarantineExternalLinks: true,
  vaultSites: [],
  appearance: 'light',
  forceDarkPages: true,
  // Ainda sem arquivo de teste salvo nesta versão: só confere que entra com o padrão.
  batterySaver: true,
  scriptsOffSites: [],
  spellcheck: false,
  lessMotion: false,
  forgetSitesAfter: 7,
  // Ainda sem arquivo de teste salvo nesta versão: só confere que entra com o padrão.
  autoMiniPlayer: true,
  searchShortcuts: [
    { keyword: 'dic', name: 'Dicio', url: 'https://www.dicio.com.br/pesquisa.php?q=%s' },
  ],
  // Ainda sem arquivo de teste salvo nesta versão: só confere que entra com o padrão.
  archiveIdleTabsAfter: null,
  // Ainda sem arquivo de teste salvo nesta versão: só confere que entra com o padrão.
  virtualGamepadSites: [],
  virtualGamepad: DEFAULT_VIRTUAL_GAMEPAD,
  // Ainda sem arquivo de teste salvo nesta versão: só confere que entra com o padrão.
  bookmarksBar: false,
  udpSites: [],
};

/**
 * Em que versão cada campo apareceu, escrito à mão a partir do git (não da tabela do código):
 * o que o usuário escolheu antes tem de sobreviver; o que veio depois recebe o padrão.
 */
const ADDED_IN: Record<keyof typeof SAVED, number> = {
  adblockEnabled: 0,
  protectionExceptions: 2,
  filterUpdatesEnabled: 3,
  blockThirdPartyCookies: 4,
  sitePermissions: 5,
  resourceProfile: 6,
  searchEngine: 7,
  askDownloadLocation: 8,
  siteZoom: 9,
  restoreSession: 10,
  autoUpdate: 11,
  proxy: 12,
  secureDns: 13,
  clearOnExit: 14,
  cpuUnlimitedSites: 15,
  learnedFingerprinters: 16,
  quarantineExternalLinks: 17,
  vaultSites: 18,
  appearance: 19,
  forceDarkPages: 19,
  batterySaver: 20,
  scriptsOffSites: 21,
  spellcheck: 22,
  lessMotion: 23,
  forgetSitesAfter: 24,
  autoMiniPlayer: 25,
  searchShortcuts: 26,
  archiveIdleTabsAfter: 27,
  virtualGamepadSites: 28,
  virtualGamepad: 28,
  bookmarksBar: 29,
  udpSites: 30,
};

function expectedFor(version: number): Preferences {
  const kept = Object.entries(SAVED).filter(
    ([key]) => ADDED_IN[key as keyof typeof SAVED] <= version,
  );
  return { ...DEFAULT_PREFERENCES, ...Object.fromEntries(kept) };
}

describe('migração de dados de versões antigas', () => {
  let directory: string;
  let logger: Logger;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'glove-migracao-'));
    logger = { warn: vi.fn(), error: vi.fn() };
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  async function loadPreferences(fixture: string) {
    const path = join(directory, 'preferences.json');
    copyFileSync(join(FIXTURES, 'preferences', `${fixture}.json`), path);
    const repository = new JsonPreferencesRepository(path, logger);
    const loaded = await repository.load();
    // Gravar e abrir de novo não muda nada: a migração roda uma vez só.
    await repository.save(loaded);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual(loaded);
    expect(await repository.load()).toEqual(loaded);
    return loaded;
  }

  const VERSIONS: [string, number][] = [
    ['v00-mvp', 0],
    ...Array.from({ length: 14 }, (_, index): [string, number] => [
      `v${String(index + 1).padStart(2, '0')}`,
      index + 1,
    ]),
  ];

  it.each(VERSIONS)(
    'preferências %s: mantém o que o usuário escolheu',
    async (fixture, version) => {
      expect(await loadPreferences(fixture)).toEqual(expectedFor(version));
      expect(logger.warn).not.toHaveBeenCalled();
    },
  );

  it('preferências v9 do build de desenvolvimento do FEAT-024: só "reabrir abas" volta ao padrão', async () => {
    // Esse build também gravava a versão 9, mas com restoreSession e sem zoom. Ele não saiu
    // em release; o importante é o resto das escolhas sobreviver.
    expect(await loadPreferences('v09-dev-restaurar-sessao')).toEqual({
      ...expectedFor(8),
      siteZoom: {},
      restoreSession: false,
    });
  });

  it('preferências v13 com o DNS "automatic" de um build de desenvolvimento: volta ao DNS do sistema', async () => {
    expect(await loadPreferences('v13-dev-dns-automatico')).toEqual({
      ...expectedFor(13),
      secureDns: { mode: 'system' },
    });
  });

  it('sessão da versão 1 (FEAT-024) reabre as mesmas janelas', () => {
    const path = join(directory, 'session.json');
    copyFileSync(join(FIXTURES, 'session-v1.json'), path);
    expect(new JsonSessionRepository(path, logger).load()).toEqual([
      {
        tabs: [
          { url: 'https://exemplo.com/caixa', title: 'Caixa de entrada' },
          { url: 'http://intranet.test:8080/', title: 'Intranet' },
        ],
        active: 1,
      },
      { tabs: [{ url: 'https://banco.com.br/', title: 'Banco' }], active: 0 },
    ]);
  });

  function databaseFrom(fixture: string, name: string): string {
    const path = join(directory, name);
    const database = new DatabaseSync(path);
    database.exec(readFileSync(join(FIXTURES, fixture), 'utf8'));
    database.close();
    return path;
  }

  it('histórico do esquema 1 (FEAT-019): pesquisa, sugere e apaga por site', () => {
    const path = databaseFrom('history-v1.sql', 'history.sqlite');
    const history = new SqliteHistoryRepository({ path, logger, now: () => NOW });
    try {
      // A visita de 100 dias atrás sai pela retenção de 90 dias.
      expect(history.search({ query: '', before: null }).entries.map(({ url }) => url)).toEqual([
        'https://exemplo.com/caixa',
        'https://mail.exemplo.com/',
        'https://banco.com.br/',
      ]);
      expect(history.suggest('caixa', 5)).toEqual([
        { url: 'https://exemplo.com/caixa', title: 'Caixa de entrada' },
      ]);
      history.recordVisit('https://exemplo.com/caixa', NOW);
      history.removeMatching({ since: null, site: 'exemplo.com' });
      expect(history.search({ query: '', before: null }).entries.map(({ url }) => url)).toEqual([
        'https://banco.com.br/',
      ]);
    } finally {
      history.close();
    }
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('favoritos do esquema 1 (FEAT-020): árvore, estrela e apagar pasta', () => {
    const path = databaseFrom('bookmarks-v1.sql', 'bookmarks.sqlite');
    const bookmarks = new SqliteBookmarkRepository({ path, logger, now: () => NOW });
    try {
      expect(bookmarks.list()).toEqual([
        { id: 1, parentId: null, kind: 'folder', title: 'Trabalho', url: null },
        { id: 4, parentId: null, kind: 'bookmark', title: 'Banco', url: 'https://banco.com.br/' },
        {
          id: 2,
          parentId: 1,
          kind: 'bookmark',
          title: 'Caixa de entrada',
          url: 'https://exemplo.com/caixa',
        },
        {
          id: 3,
          parentId: 1,
          kind: 'bookmark',
          title: 'Intranet',
          url: 'http://intranet.test:8080/',
        },
      ]);
      expect(bookmarks.isBookmarked('https://exemplo.com/caixa')).toBe(true);
      // A chave estrangeira com CASCADE do esquema 1 continua valendo.
      bookmarks.remove(1);
      expect(bookmarks.isBookmarked('https://exemplo.com/caixa')).toBe(false);
      expect(bookmarks.list().map(({ id }) => id)).toEqual([4]);
    } finally {
      bookmarks.close();
    }
    expect(logger.error).not.toHaveBeenCalled();
  });
});

describe('banco criado por um Glove mais novo', () => {
  it('abre sem baixar a versão do esquema', () => {
    const directory = mkdtempSync(join(tmpdir(), 'glove-migracao-'));
    try {
      const logger = { warn: vi.fn(), error: vi.fn() };
      const path = join(directory, 'history.sqlite');
      const newer = new DatabaseSync(path);
      newer.exec(readFileSync(join(FIXTURES, 'history-v1.sql'), 'utf8'));
      // Uma versão futura que acrescentou uma coluna.
      newer.exec('ALTER TABLE pages ADD COLUMN favicon TEXT; PRAGMA user_version = 2;');
      newer.close();

      const history = new SqliteHistoryRepository({ path, logger, now: () => NOW });
      history.recordVisit('https://novo.test/', NOW);
      expect(history.search({ query: 'novo', before: null }).entries).toHaveLength(1);
      history.close();

      const check = new DatabaseSync(path);
      expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: 2 });
      check.close();
      expect(logger.error).not.toHaveBeenCalled();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
