import type { Page } from '@playwright/test';
import { violations } from './axe-audit';
import { expect, navigate, test } from './glove-app';

// FEAT-157 (RF-DAT-14): a busca dos favoritos acha em todas as pastas e diz onde cada um mora.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title><body style="background:#fff">gatos</body>',
  },
});

const bookmarksPage = (ui: Page) => ui.getByRole('main', { name: 'Favoritos' });

async function bookmarkInsideFolder(ui: Page, url: string) {
  await navigate(ui, url);
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Favoritar esta página' }).click();
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).click();
  const page = bookmarksPage(ui);
  for (const title of ['Leitura', 'Trabalho']) {
    await page.getByRole('button', { name: 'Nova pasta' }).click();
    await page.getByRole('textbox', { name: 'Nome da pasta' }).fill(title);
    await page.getByRole('button', { name: 'Criar' }).click();
    await expect(page.getByRole('button', { name: `Abrir a pasta ${title}` })).toBeVisible();
  }
  await page.getByRole('combobox', { name: 'Mover Gatos pretos para' }).selectOption('Leitura');
  await expect(page.getByRole('button', { name: /^Gatos pretos/ })).toBeHidden();
  return page;
}

test('CA-01..CA-04: acha em outra pasta, diz onde mora, Esc limpa e nada achado orienta', async ({
  glove: { ui },
  server,
}) => {
  const page = await bookmarkInsideFolder(ui, server.url('/gatos'));
  const search = page.getByRole('searchbox', { name: 'Buscar nos favoritos' });

  // CA-01/CA-02: sem acento e pelo endereço; o achado diz a pasta onde mora.
  await search.fill('GATOS');
  const found = page.getByRole('button', { name: /^Gatos pretos/ });
  await expect(found).toContainText('em Leitura');
  await expect(page.getByRole('status').filter({ hasText: '1 encontrado' })).toBeVisible();
  await search.fill('127.0.0.1 gatos');
  await expect(found).toBeVisible();
  expect(await violations(ui)).toEqual([]);

  // CA-03: nada achado diz o que tentar.
  await search.fill('cachorros');
  await expect(page.getByText(/^Nenhum favorito encontrado\. Tente outra palavra/)).toBeVisible();

  // CA-04: Esc com texto limpa a busca e a página fica; Esc de novo fecha como antes.
  await search.focus();
  await ui.keyboard.press('Escape');
  await expect(search).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Abrir a pasta Leitura' })).toBeVisible();
  await ui.keyboard.press('Escape');
  await expect(page).toBeHidden();
});

test('CA-05/CA-06: mover e abrir a pasta de um achado', async ({ glove: { ui }, server }) => {
  const page = await bookmarkInsideFolder(ui, server.url('/gatos'));
  const search = page.getByRole('searchbox', { name: 'Buscar nos favoritos' });

  // CA-05: o "Mover" do achado oferece a raiz e a outra pasta, não a própria.
  await search.fill('gatos');
  const move = page.getByRole('combobox', { name: 'Mover Gatos pretos para' });
  await expect(move.getByRole('option')).toHaveText(['Mover para…', 'Favoritos', 'Trabalho']);
  await move.selectOption('Trabalho');
  await expect(page.getByRole('button', { name: /^Gatos pretos/ })).toContainText('em Trabalho');

  // CA-06: abrir a pasta achada mostra o que há nela, sem a busca, com o foco na lista.
  await search.fill('trab');
  await page.getByRole('button', { name: 'Abrir a pasta Trabalho' }).click();
  await expect(search).toHaveValue('');
  const entry = page.getByRole('button', { name: /^Gatos pretos/ });
  await expect(entry).toBeVisible();
  await expect(entry).not.toContainText('em Trabalho');
  await expect(entry).toBeFocused();
});
