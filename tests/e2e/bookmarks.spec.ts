import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-020.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title><body style="background:#fff">gatos</body>',
  },
});

const bookmarksPage = (ui: Page) => ui.getByRole('main', { name: 'Favoritos' });
const star = (ui: Page) => ui.getByRole('button', { name: 'Favoritar esta página' });
const openBookmarks = (ui: Page) =>
  ui.getByRole('button', { name: 'Favoritos', exact: true }).click();

/** Ctrl+D como tecla de verdade, na página da aba: o atalho é lido no principal. */
async function pressCtrlD(app: ElectronApplication, path: string): Promise<void> {
  await app.evaluate(({ webContents }, suffix) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
    if (!page) throw new Error(`Página ${suffix} não encontrada.`);
    page.focus();
    page.sendInputEvent({ type: 'keyDown', keyCode: 'D', modifiers: ['control'] });
    page.sendInputEvent({ type: 'keyUp', keyCode: 'D', modifiers: ['control'] });
  }, path);
}

test('CA-01..CA-04: estrela, Ctrl+D, pastas, mover, renomear, abrir e apagar', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();

  // CA-01/CA-02: a estrela favorita; Ctrl+D na página desfaz e refaz.
  await expect(star(ui)).toHaveAttribute('aria-pressed', 'false');
  await star(ui).click();
  await expect(star(ui)).toHaveAttribute('aria-pressed', 'true');
  await pressCtrlD(app, '/gatos');
  await expect(star(ui)).toHaveAttribute('aria-pressed', 'false');
  await pressCtrlD(app, '/gatos');
  await expect(star(ui)).toHaveAttribute('aria-pressed', 'true');

  // CA-03: o favorito aparece na raiz; uma pasta nova recebe o favorito.
  await openBookmarks(ui);
  const page = bookmarksPage(ui);
  await expect(page.getByRole('button', { name: /^Gatos pretos/ })).toBeVisible();
  await page.getByRole('button', { name: 'Nova pasta' }).click();
  await page.getByRole('textbox', { name: 'Nome da pasta' }).fill('Leitura');
  await page.getByRole('button', { name: 'Criar' }).click();
  await expect(page.getByRole('button', { name: 'Abrir a pasta Leitura' })).toBeVisible();

  await page.getByRole('combobox', { name: 'Mover Gatos pretos para' }).selectOption('Leitura');
  await expect(page.getByRole('button', { name: /^Gatos pretos/ })).toBeHidden();
  await page.getByRole('button', { name: 'Abrir a pasta Leitura' }).click();
  await expect(page.getByRole('button', { name: /^Gatos pretos/ })).toBeVisible();

  // CA-04: renomear e abrir.
  await page.getByRole('button', { name: 'Renomear Gatos pretos' }).click();
  await page.getByRole('textbox', { name: 'Novo nome' }).fill('Gatos');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page
    .getByRole('button', { name: /^Gatos/ })
    .first()
    .click();
  await expect(page).toBeHidden();

  // Apagar a pasta pede confirmação e leva a estrela junto.
  await openBookmarks(ui);
  await bookmarksPage(ui).getByRole('button', { name: 'Favoritos', exact: true }).click();
  await bookmarksPage(ui).getByRole('button', { name: 'Apagar Leitura' }).click();
  await bookmarksPage(ui).getByRole('button', { name: 'Apagar', exact: true }).click();
  await expect(bookmarksPage(ui).getByText('Esta pasta está vazia.')).toBeVisible();
  await ui.keyboard.press('Escape');
  await expect(star(ui)).toHaveAttribute('aria-pressed', 'false');
});

test('CA-05/CA-06: importar e exportar HTML', async ({ glove: { app, ui } }) => {
  const directory = mkdtempSync(join(tmpdir(), 'glove-bookmarks-e2e-'));
  const source = join(directory, 'de-outro-navegador.html');
  const target = join(directory, 'exportado.html');
  writeFileSync(
    source,
    `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
  <DT><H3>Barra</H3>
  <DL><p>
    <DT><A HREF="https://exemplo.test/a">Página A</A>
    <DT><A HREF="javascript:alert(1)">Ruim</A>
  </DL><p>
</DL><p>`,
  );
  // O seletor de arquivo do sistema não abre no teste: responde com os caminhos.
  await app.evaluate(
    ({ dialog }, paths) => {
      Object.assign(dialog, {
        showOpenDialog: () => Promise.resolve({ canceled: false, filePaths: [paths.source] }),
        showSaveDialog: () => Promise.resolve({ canceled: false, filePath: paths.target }),
      });
    },
    { source, target },
  );

  try {
    await openBookmarks(ui);
    const page = bookmarksPage(ui);
    await page.getByRole('button', { name: 'Importar HTML' }).click();
    await expect(page.getByRole('status')).toHaveText('2 itens importados na pasta "Importados".');
    await page.getByRole('button', { name: 'Abrir a pasta Importados' }).click();
    await page.getByRole('button', { name: 'Abrir a pasta Barra' }).click();
    await expect(page.getByRole('button', { name: /^Página A/ })).toBeVisible();
    await expect(page.getByRole('listitem')).toHaveCount(1);

    await page.getByRole('button', { name: 'Exportar HTML' }).click();
    await expect(page.getByRole('status')).toHaveText('Favoritos exportados.');
    const exported = readFileSync(target, 'utf8');
    expect(exported).toContain('<H3>Importados</H3>');
    expect(exported).toContain('<A HREF="https://exemplo.test/a">Página A</A>');
    expect(exported).not.toContain('javascript:');
  } finally {
    rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
