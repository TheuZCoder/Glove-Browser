import { describe, expect, it } from 'vitest';
import {
  isFirefoxBookmarkRow,
  firefoxBookmarkTree,
  firefoxDefaultProfile,
  parseChromiumBookmarks,
  sourceLocations,
  type FirefoxBookmarkRow,
} from './browser-import';
import { MAX_IMPORTED_ITEMS } from './netscape-html';

describe('sourceLocations (FEAT-036)', () => {
  it('conhece os caminhos do Windows', () => {
    const locations = sourceLocations('win32', 'C:\\Users\\ana\\');
    expect(locations.find(({ id }) => id === 'chrome')?.path).toBe(
      'C:\\Users\\ana/AppData/Local/Google/Chrome/User Data/Default/Bookmarks',
    );
    expect(locations.find(({ id }) => id === 'firefox')?.path).toBe(
      'C:\\Users\\ana/AppData/Roaming/Mozilla/Firefox',
    );
  });

  it('no Linux, procura o Firefox também no Snap e no Flatpak', () => {
    const firefox = sourceLocations('linux', '/home/ana').filter(({ id }) => id === 'firefox');
    expect(firefox.map(({ path }) => path)).toEqual([
      '/home/ana/.mozilla/firefox',
      '/home/ana/snap/firefox/common/.mozilla/firefox',
      '/home/ana/.var/app/org.mozilla.firefox/.mozilla/firefox',
    ]);
  });

  it('não conhece o macOS ainda (D-03)', () => {
    expect(sourceLocations('darwin', '/Users/ana')).toEqual([]);
  });
});

describe('parseChromiumBookmarks', () => {
  it('lê a barra, os outros e os do celular, pulando o que não é da web', () => {
    const result = parseChromiumBookmarks({
      roots: {
        bookmark_bar: {
          children: [
            { type: 'url', name: 'Exemplo', url: 'https://exemplo.com/' },
            { type: 'url', name: 'Perigo', url: 'javascript:alert(1)' },
            {
              type: 'folder',
              name: 'Trabalho',
              children: [{ type: 'url', name: '', url: 'https://trabalho.com/' }],
            },
          ],
        },
        other: { children: [] },
        synced: { children: [{ type: 'url', name: 'Celular', url: 'https://m.com/' }] },
      },
    });
    expect(result).toEqual({
      ok: true,
      count: 4,
      items: [
        {
          kind: 'folder',
          title: 'Barra de favoritos',
          children: [
            { kind: 'bookmark', title: 'Exemplo', url: 'https://exemplo.com/' },
            {
              kind: 'folder',
              title: 'Trabalho',
              children: [
                { kind: 'bookmark', title: 'https://trabalho.com/', url: 'https://trabalho.com/' },
              ],
            },
          ],
        },
        {
          kind: 'folder',
          title: 'Favoritos do celular',
          children: [{ kind: 'bookmark', title: 'Celular', url: 'https://m.com/' }],
        },
      ],
    });
  });

  it.each([null, 'x', {}, { roots: 1 }])('arquivo estranho vira lista vazia: %j', (json) => {
    expect(parseChromiumBookmarks(json)).toEqual({ ok: true, items: [], count: 0 });
  });

  it('recusa arquivos com itens demais', () => {
    const children = Array.from({ length: MAX_IMPORTED_ITEMS + 1 }, (_, index) => ({
      type: 'url',
      name: String(index),
      url: `https://s${String(index)}.com/`,
    }));
    expect(parseChromiumBookmarks({ roots: { other: { children } } })).toEqual({
      ok: false,
      reason: 'too-many',
    });
  });
});

describe('firefoxDefaultProfile', () => {
  it('usa o perfil da instalação (Firefox 67+)', () => {
    const ini = [
      '[Profile1]',
      'Name=default',
      'IsRelative=1',
      'Path=Profiles/abc.default',
      'Default=1',
      '',
      '[Profile0]',
      'Name=default-release',
      'IsRelative=1',
      'Path=Profiles/xyz.default-release',
      '',
      '[Install4F96D1932A9F858E]',
      'Default=Profiles/xyz.default-release',
      'Locked=1',
    ].join('\r\n');
    expect(firefoxDefaultProfile(ini)).toEqual({
      path: 'Profiles/xyz.default-release',
      relative: true,
    });
  });

  it('sem instalação, usa o marcado como padrão; caminho absoluto continua absoluto', () => {
    const ini = '[Profile0]\nIsRelative=0\nPath=/dados/firefox\nDefault=1\n';
    expect(firefoxDefaultProfile(ini)).toEqual({ path: '/dados/firefox', relative: false });
    expect(firefoxDefaultProfile('[General]\nStartWithLastProfile=1\n')).toBeNull();
  });
});

describe('firefoxBookmarkTree', () => {
  const row = (
    id: number,
    parent: number,
    type: number,
    title: string | null,
    url: string | null = null,
    guid = `guid${String(id)}`,
  ): FirefoxBookmarkRow => ({ id, parent, type, title, url, guid });

  it('monta as pastas a partir das raízes, sem separadores nem endereços internos', () => {
    const rows = [
      row(1, 0, 2, '', null, 'root________'),
      row(2, 1, 2, 'menu', null, 'menu________'),
      row(3, 1, 2, 'toolbar', null, 'toolbar_____'),
      row(10, 3, 1, 'Exemplo', 'https://exemplo.com/'),
      row(11, 3, 3, null),
      row(12, 3, 1, 'Interno', 'place:sort=8'),
      row(13, 3, 2, 'Pasta'),
      row(14, 13, 1, null, 'https://dentro.com/'),
    ];
    expect(firefoxBookmarkTree(rows)).toEqual({
      ok: true,
      count: 3,
      items: [
        {
          kind: 'folder',
          title: 'Barra de favoritos',
          children: [
            { kind: 'bookmark', title: 'Exemplo', url: 'https://exemplo.com/' },
            {
              kind: 'folder',
              title: 'Pasta',
              children: [
                { kind: 'bookmark', title: 'https://dentro.com/', url: 'https://dentro.com/' },
              ],
            },
          ],
        },
      ],
    });
  });

  it('não entra em laço com um banco estragado', () => {
    const rows = [
      row(3, 0, 2, 'toolbar', null, 'toolbar_____'),
      row(5, 3, 2, 'a'),
      row(3, 5, 2, 'b'),
    ];
    expect(firefoxBookmarkTree(rows).ok).toBe(true);
  });
});

describe('isFirefoxBookmarkRow', () => {
  const ROW = { id: 1, parent: 0, type: 1, title: null, guid: 'abc', url: 'https://a.test/' };

  it('aceita a linha com os tipos do banco do Firefox', () => {
    expect(isFirefoxBookmarkRow(ROW)).toBe(true);
    expect(isFirefoxBookmarkRow({ ...ROW, url: null, title: 'Pasta' })).toBe(true);
  });

  it('recusa a linha com um campo de tipo errado', () => {
    expect(isFirefoxBookmarkRow({ ...ROW, id: '1' })).toBe(false);
    expect(isFirefoxBookmarkRow({ ...ROW, guid: null })).toBe(false);
    expect(isFirefoxBookmarkRow({ ...ROW, url: 7 })).toBe(false);
    expect(isFirefoxBookmarkRow(null)).toBe(false);
  });
});
