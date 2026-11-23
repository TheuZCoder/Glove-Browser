import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { findBookmarkSources, readBrowserBookmarks } from './browser-bookmarks';

let home: string;
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

function fakeHome(): string {
  home = mkdtempSync(join(tmpdir(), 'glove-home-'));
  return home;
}

function writeChrome(base: string): void {
  const directory = join(base, '.config/google-chrome/Default');
  mkdirSync(directory, { recursive: true });
  writeFileSync(
    join(directory, 'Bookmarks'),
    JSON.stringify({
      roots: { bookmark_bar: { children: [{ type: 'url', name: 'A', url: 'https://a.com/' }] } },
    }),
  );
}

function writeFirefox(base: string): void {
  const firefox = join(base, '.mozilla/firefox');
  const profile = join(firefox, 'Profiles/x.default-release');
  mkdirSync(profile, { recursive: true });
  writeFileSync(
    join(firefox, 'profiles.ini'),
    '[Profile0]\nIsRelative=1\nPath=Profiles/x.default-release\n\n[InstallABC]\nDefault=Profiles/x.default-release\n',
  );
  const database = new DatabaseSync(join(profile, 'places.sqlite'));
  database.exec(`
    CREATE TABLE moz_places (id INTEGER PRIMARY KEY, url TEXT);
    CREATE TABLE moz_bookmarks (id INTEGER PRIMARY KEY, type INTEGER, fk INTEGER, parent INTEGER,
      position INTEGER, title TEXT, guid TEXT);
    INSERT INTO moz_places VALUES (1, 'https://firefox.com/');
    INSERT INTO moz_bookmarks VALUES (1, 2, NULL, 0, 0, '', 'root________');
    INSERT INTO moz_bookmarks VALUES (2, 2, NULL, 1, 0, 'toolbar', 'toolbar_____');
    INSERT INTO moz_bookmarks VALUES (3, 1, 1, 2, 0, 'Firefox', 'aaaaaaaaaaaa');
  `);
  database.close();
}

describe('favoritos de outros navegadores (FEAT-036)', () => {
  it('acha só os navegadores com favoritos', () => {
    const base = fakeHome();
    expect(findBookmarkSources('linux', base)).toEqual([]);
    writeChrome(base);
    writeFirefox(base);
    expect(findBookmarkSources('linux', base).map(({ id }) => id)).toEqual(['chrome', 'firefox']);
  });

  it('lê o Chrome e o Firefox', () => {
    const base = fakeHome();
    writeChrome(base);
    writeFirefox(base);
    const sources = findBookmarkSources('linux', base);
    const read = (id: string) => {
      const location = sources.find((source) => source.id === id)?.location;
      if (!location) throw new Error(id);
      return readBrowserBookmarks(location);
    };
    expect(read('chrome')).toMatchObject({ ok: true, count: 1 });
    expect(read('firefox')).toEqual({
      ok: true,
      count: 1,
      items: [
        {
          kind: 'folder',
          title: 'Barra de favoritos',
          children: [{ kind: 'bookmark', title: 'Firefox', url: 'https://firefox.com/' }],
        },
      ],
    });
  });

  it('arquivo estragado vira erro claro', () => {
    const base = fakeHome();
    writeChrome(base);
    const [source] = findBookmarkSources('linux', base);
    writeFileSync(join(base, '.config/google-chrome/Default/Bookmarks'), '{ não é json');
    if (!source) throw new Error('sem fonte');
    expect(() => readBrowserBookmarks(source.location)).toThrow(
      'Não foi possível ler os favoritos desse navegador.',
    );
  });
});
