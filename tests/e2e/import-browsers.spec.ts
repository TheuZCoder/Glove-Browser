import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Page } from '@playwright/test';
import { sourceLocations } from '../../src/main/domain/bookmarks/browser-import';
import { expect, test } from './glove-app';

// FEAT-036. Uma pasta de usuário de mentira, com o Chrome e o Firefox, no lugar da real.
// Os caminhos vêm da mesma regra que o Glove usa, então valem no Windows e no Linux.
const home = mkdtempSync(join(tmpdir(), 'glove-e2e-home-'));
const locationOf = (id: 'chrome' | 'firefox') => {
  const location = sourceLocations(process.platform, home).find((each) => each.id === id);
  if (!location) throw new Error(`Sem pasta do ${id} em ${process.platform}.`);
  return location.path;
};

const chromeBookmarks = locationOf('chrome');
mkdirSync(dirname(chromeBookmarks), { recursive: true });
writeFileSync(
  chromeBookmarks,
  JSON.stringify({
    roots: {
      bookmark_bar: {
        children: [
          { type: 'url', name: 'Do Chrome', url: 'https://chrome.test/' },
          { type: 'folder', name: 'Pasta do Chrome', children: [] },
        ],
      },
    },
  }),
);

const firefox = locationOf('firefox');
mkdirSync(join(firefox, 'Profiles/p.default-release'), { recursive: true });
writeFileSync(
  join(firefox, 'profiles.ini'),
  '[Profile0]\nIsRelative=1\nPath=Profiles/p.default-release\nDefault=1\n',
);
const places = new DatabaseSync(join(firefox, 'Profiles/p.default-release/places.sqlite'));
places.exec(`
  CREATE TABLE moz_places (id INTEGER PRIMARY KEY, url TEXT);
  CREATE TABLE moz_bookmarks (id INTEGER PRIMARY KEY, type INTEGER, fk INTEGER, parent INTEGER,
    position INTEGER, title TEXT, guid TEXT);
  INSERT INTO moz_places VALUES (1, 'https://firefox.test/');
  INSERT INTO moz_bookmarks VALUES (1, 2, NULL, 0, 0, '', 'root________');
  INSERT INTO moz_bookmarks VALUES (2, 2, NULL, 1, 0, 'menu', 'menu________');
  INSERT INTO moz_bookmarks VALUES (3, 1, 1, 2, 0, 'Do Firefox', 'aaaaaaaaaaaa');
`);
places.close();

test.use({ launchArgs: [`--glove-test-home=${home}`] });

test.afterAll(() => {
  rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const bookmarksPage = (ui: Page) => ui.getByRole('main', { name: 'Favoritos' });

test('CA-01..CA-03: lista os navegadores encontrados e importa de cada um', async ({
  glove: { ui },
}) => {
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).click();
  const page = bookmarksPage(ui);
  await page.getByRole('button', { name: 'Importar de outro navegador' }).click();
  const choices = page.getByRole('group', { name: 'Importar de:' });
  await expect(choices.getByRole('button')).toHaveText(['Google Chrome', 'Firefox']);

  await choices.getByRole('button', { name: 'Google Chrome' }).click();
  await expect(page.getByRole('status')).toHaveText(
    '3 itens importados na pasta "Importados do Google Chrome".',
  );
  await page.getByRole('button', { name: 'Abrir a pasta Importados do Google Chrome' }).click();
  await page.getByRole('button', { name: 'Abrir a pasta Barra de favoritos' }).click();
  await expect(page.getByRole('button', { name: /^Do Chrome/ })).toBeVisible();

  await page.getByRole('button', { name: 'Importar de outro navegador' }).click();
  await page
    .getByRole('group', { name: 'Importar de:' })
    .getByRole('button', { name: 'Firefox' })
    .click();
  await expect(page.getByRole('status')).toHaveText(
    '2 itens importados na pasta "Importados do Firefox".',
  );
});
