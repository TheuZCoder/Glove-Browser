import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-059: uma página de mais de 3 MB (os dados) que depois pede uma fonte da web. No perfil
// Economia, a fonte não sai. O título conta quando a página terminou de tentar.
const HEAVY_PAGE = `<title>Pesada</title><body>
  <script>
    const done = () => { document.title = 'Pesada: pronto'; };
    const font = () => new FontFace('Letra', 'url(/letra.woff2)').load().then(done, done);
    fetch('/dados.bin')
      .then((response) => response.arrayBuffer())
      .then(() => setTimeout(font, 500));
  </script>
</body>`;

test.use({
  pages: { '/pesada': HEAVY_PAGE, '/dados.bin': 'x'.repeat(4 * 1024 * 1024), '/letra.woff2': 'x' },
});

const chip = (ui: Page) => ui.getByRole('button', { name: /passou de 3 MB/ });

test('CA-01..CA-03: no perfil Economia, a página pesada para as fontes; um clique libera o site', async ({
  glove: { ui },
  server,
}) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await ui.getByRole('radio', { name: /Economia/ }).click();
  await ui.keyboard.press('Escape');

  await navigate(ui, server.url('/pesada', 'jornal.test'));
  await expect(ui.getByRole('tab', { name: 'Pesada: pronto' })).toBeVisible();
  await expect(chip(ui)).toContainText('Dieta: 1 item parado');

  await chip(ui).click();
  await expect(ui.getByRole('tab', { name: 'Pesada: pronto' })).toBeVisible();
  await expect(chip(ui)).toHaveCount(0);
});

test('CA-04: no perfil Equilíbrio, a mesma página não tem dieta', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/pesada', 'jornal.test'));
  await expect(ui.getByRole('tab', { name: 'Pesada: pronto' })).toBeVisible();
  await expect(chip(ui)).toHaveCount(0);
});
