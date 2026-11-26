import { describe, expect, it } from 'vitest';
import {
  addressLike,
  anyValue,
  fuzz,
  FUZZ_RUNS,
  mutate,
  type Random,
} from '../../../tests/support/fuzz';
import { parseBookmarksHtml } from './bookmarks/netscape-html';
import { parseChromiumBookmarks } from './bookmarks/browser-import';
import { DEFAULT_PREFERENCES, parsePreferences, PREFERENCES_VERSION } from './preferences';
import { parseSavedSession, SAVED_SESSION_VERSION } from './session/saved-session';

// Fase 7, item 5: o que está no disco pode ter sido escrito por uma versão antiga, cortado ao
// meio por uma queda de energia ou mexido à mão. Ler nunca pode lançar, e o que sai da leitura
// tem de ser lido de novo igual (senão cada partida mudaria as preferências um pouco).

const VALID_PREFERENCES = {
  ...DEFAULT_PREFERENCES,
  protectionExceptions: ['a.com', 'b.org'],
  sitePermissions: { 'a.com': { camera: 'allow', notifications: 'deny' } },
  searchEngine: 'mojeek',
  siteZoom: { 'a.com': 1.25 },
  proxy: {
    server: { kind: 'socks5', host: '127.0.0.1', port: 9050 },
    normalWindows: true,
    privateWindows: false,
  },
  secureDns: { mode: 'custom', template: 'https://dns.exemplo.net/dns-query' },
  clearOnExit: { enabled: true, keepSites: ['a.com'] },
};
const PREFERENCE_KEYS = [
  ...Object.keys(VALID_PREFERENCES),
  'server',
  'kind',
  'host',
  'port',
  'mode',
  'provider',
  'template',
  'enabled',
  'keepSites',
  'camera',
  'a.com',
];

/** Um arquivo de preferências estragado, de uma versão qualquer. */
function storedPreferences(random: Random): unknown {
  if (random.chance(0.1)) return anyValue(random, PREFERENCE_KEYS);
  const mutated = mutate(random, VALID_PREFERENCES, PREFERENCE_KEYS);
  if (random.chance(0.3) && mutated !== null && typeof mutated === 'object') {
    return { ...mutated, version: random.int(PREFERENCES_VERSION + 3) - 1 };
  }
  return mutated;
}

const VALID_SESSION = {
  version: SAVED_SESSION_VERSION,
  windows: [
    {
      tabs: [
        { url: 'https://a.com/', title: 'A' },
        { url: 'http://b.org/x', title: 'B' },
      ],
      active: 1,
    },
  ],
};
const SESSION_KEYS = ['version', 'windows', 'tabs', 'active', 'url', 'title'];

describe('dados guardados (fuzz)', () => {
  it('parsePreferences não lança e o que devolve é lido de novo igual', () => {
    const seen = new Set<string>();
    fuzz(FUZZ_RUNS, (random) => {
      const parsed = parsePreferences(storedPreferences(random));
      seen.add(parsed.status);
      expect(parsed.preferences.version).toBe(PREFERENCES_VERSION);
      // O que o Glove grava é JSON: depois de gravar e ler, nada muda.
      const saved: unknown = JSON.parse(JSON.stringify(parsed.preferences));
      expect(parsePreferences(saved)).toEqual({ status: 'valid', preferences: parsed.preferences });
    });
    // O fuzz chega aos três caminhos: válido, migrado e recusado.
    expect([...seen].sort()).toEqual(['invalid', 'migrated', 'valid']);
  });

  it('parseSavedSession não lança, respeita os limites e é estável', () => {
    fuzz(FUZZ_RUNS, (random) => {
      const raw = random.chance(0.2)
        ? anyValue(random, SESSION_KEYS)
        : mutate(random, VALID_SESSION, SESSION_KEYS);
      const windows = parseSavedSession(raw);
      for (const { tabs, active } of windows) {
        expect(tabs.length).toBeGreaterThan(0);
        expect(Number.isInteger(active) && active >= 0 && active < tabs.length).toBe(true);
        for (const { url } of tabs) expect(url).toMatch(/^https?:\/\//i);
      }
      const saved: unknown = JSON.parse(
        JSON.stringify({ version: SAVED_SESSION_VERSION, windows }),
      );
      expect(parseSavedSession(saved)).toEqual(windows);
    });
  });

  it('importar favoritos de arquivos estragados não lança', () => {
    const chromium = {
      roots: {
        bookmark_bar: {
          type: 'folder',
          name: 'Barra',
          children: [{ type: 'url', name: 'A', url: 'https://a.com/' }],
        },
        other: { type: 'folder', children: [] },
      },
    };
    const keys = [
      'roots',
      'bookmark_bar',
      'other',
      'synced',
      'type',
      'name',
      'url',
      'children',
      'folder',
    ];
    fuzz(FUZZ_RUNS, (random) => {
      const result = parseChromiumBookmarks(mutate(random, chromium, keys));
      expect(result).toBeDefined();
      const html = `<DL><p><DT><A HREF="${addressLike(random)}">${addressLike(random)}</A>${random.chance(0.5) ? '<DT><H3>' : ''}</DL>`;
      expect(
        parseBookmarksHtml(random.chance(0.5) ? html : html.slice(0, random.int(html.length))),
      ).toBeDefined();
    });
  });
});
