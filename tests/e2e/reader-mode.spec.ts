import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-086: modo leitura mostra o artigo e tira a página da memória.

const PARAGRAPH =
  'Este é um parágrafo do artigo, longo o bastante para contar como texto corrido. ';

test.use({
  pages: {
    '/artigo': `<!doctype html><title>Artigo de teste</title>
      <nav><a href="/">Menu do site</a></nav>
      <aside>Leia também: outra coisa</aside>
      <article>
        <h2>Primeira parte</h2>
        <p>${PARAGRAPH.repeat(3)}</p>
        <blockquote>Uma citação importante</blockquote>
        <ul><li>Item um</li><li>Item dois</li></ul>
        <p style="display:none">Texto escondido</p>
      </article>
      <footer>Rodapé do site</footer>`,
    '/busca': '<!doctype html><title>Busca</title><input placeholder="buscar">',
  },
});

test('CA-01/CA-03: o artigo aparece sem a página, e a página volta a pedido', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/artigo'));
  await expect(ui.getByRole('tab', { name: /Artigo de teste/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await ui.getByRole('button', { name: 'Modo leitura' }).click();

  const reader = ui.getByRole('main', { name: 'Modo leitura' });
  await expect(reader).toBeVisible();
  await expect(reader.getByRole('heading', { name: 'Primeira parte' })).toBeVisible();
  await expect(reader.getByText('Uma citação importante')).toBeVisible();
  await expect(reader.getByRole('listitem')).toHaveCount(2);
  await expect(reader.getByText('Menu do site')).toHaveCount(0);
  await expect(reader.getByText('Leia também')).toHaveCount(0);
  await expect(reader.getByText('Rodapé do site')).toHaveCount(0);
  await expect(reader.getByText('Texto escondido')).toHaveCount(0);
  // A página saiu da memória: nenhuma view, e a aba aparece suspensa.
  expect(await visiblePageViews(app)).toBe(0);
  expect(await pageProcesses(app)).toBe(0);

  await ui.getByRole('button', { name: 'Ver a página original' }).click();
  await expect(reader).toBeHidden();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
});

test('CA-02: página sem artigo avisa e continua aberta', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/busca'));
  await expect(ui.getByRole('tab', { name: /Busca/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await ui.getByRole('button', { name: 'Modo leitura' }).click();

  await expect(ui.getByText('Esta página não tem um artigo para o modo leitura.')).toBeVisible();
  expect(await visiblePageViews(app)).toBe(1);
});

/** Conteúdos web de página (fora a UI) vivos no processo principal. */
function pageProcesses(app: ElectronApplication): Promise<number> {
  return app.evaluate(
    ({ webContents }) =>
      webContents.getAllWebContents().filter((contents) => !contents.getURL().startsWith('glove:'))
        .length,
  );
}
