import type { Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-096. A nova guia mostra os sites mais visitados do histórico local; sem histórico, ou na
// janela privada, ficam os atalhos fixos.
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
  },
});

const topSites = (ui: Page) => ui.getByRole('list', { name: 'Sites mais visitados' });

async function openNewTab(ui: Page): Promise<void> {
  await ui.getByRole('button', { name: 'Nova guia' }).click();
  await expect(ui.getByRole('tab', { name: /Nova guia/, selected: true })).toBeVisible();
}

test('CA-01/CA-02: os mais visitados aparecem na ordem e saem pelo "tirar"', async ({
  glove: { ui },
  server,
}) => {
  // Antes de qualquer visita, os atalhos fixos.
  await expect(ui.getByRole('button', { name: /GitHub/ })).toBeVisible();

  await navigate(ui, server.url('/um', 'videos.test'));
  await expect(ui.getByRole('tab', { name: /Um/ })).toBeVisible();
  await navigate(ui, server.url('/dois', 'videos.test'));
  await expect(ui.getByRole('tab', { name: /Dois/ })).toBeVisible();
  await navigate(ui, server.url('/um', 'noticias.test'));
  await expect(ui.getByRole('tab', { name: /Um/ })).toBeVisible();

  await openNewTab(ui);
  const list = topSites(ui);
  await expect(list.getByRole('listitem')).toHaveText(['Vvideos.test', 'Nnoticias.test']);
  await expect(ui.getByRole('button', { name: /GitHub/ })).toBeHidden();

  await list.getByRole('button', { name: 'Tirar videos.test dos mais visitados' }).click();
  await expect(list.getByRole('listitem')).toHaveText(['Nnoticias.test']);

  // Abrir um deles leva à origem do site.
  await list
    .getByRole('button', { name: /noticias\.test/ })
    .first()
    .click();
  await expect(ui.getByRole('tab', { name: /Um|noticias/, selected: true })).toBeVisible();
});

test('CA-03: a janela privada nunca mostra os mais visitados', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um', 'videos.test'));
  await expect(ui.getByRole('tab', { name: /Um/ })).toBeVisible();
  const privateUi = await openPrivateWindow(app, ui);
  await expect(privateUi.getByRole('button', { name: /GitHub/ })).toBeVisible();
  await expect(topSites(privateUi)).toBeHidden();
});
