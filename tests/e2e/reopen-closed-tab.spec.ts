import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-017. Títulos sem letras de "Fechar" e "Nova guia", para achar a aba pelo começo do nome.
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
    '/tres': '<title>Tres</title><body>tres</body>',
  },
});

const tab = (ui: Page, title: string) => ui.getByRole('tab', { name: new RegExp(`^${title}$`) });
const order = (ui: Page) => ui.locator('.tab .tab-label').allTextContents();

/** Ctrl+Shift+T como tecla de verdade na UI: o atalho é lido no principal. */
async function reopenShortcut(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/index.html'));
    if (!ui) throw new Error('UI não encontrada.');
    ui.focus();
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'T', modifiers: ['control', 'shift'] });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'T', modifiers: ['control', 'shift'] });
  });
}

test('CA-01/CA-02: Ctrl+Shift+T reabre a aba no mesmo lugar, com o histórico', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(tab(ui, 'Um')).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(tab(ui, 'Dois')).toBeVisible();
  await navigate(ui, server.url('/tres'));
  await expect(tab(ui, 'Tres')).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();

  await ui
    .locator('.tab', { has: tab(ui, 'Tres') })
    .getByTitle('Fechar Tres')
    .click();
  await expect.poll(() => order(ui)).toEqual(['Um', 'Nova guia']);

  await reopenShortcut(app);
  await expect.poll(() => order(ui)).toEqual(['Um', 'Tres', 'Nova guia']);
  await expect(tab(ui, 'Tres')).toHaveAttribute('aria-selected', 'true');
  // O histórico voltou junto: "Voltar" leva à página anterior da aba.
  await ui.getByRole('button', { name: 'Voltar' }).click();
  await expect(tab(ui, 'Dois')).toBeVisible();
});

test('CA-03: sem aba fechada, o atalho não faz nada', async ({ glove: { app, ui } }) => {
  await reopenShortcut(app);
  await expect.poll(() => order(ui)).toEqual(['Nova guia']);
});
