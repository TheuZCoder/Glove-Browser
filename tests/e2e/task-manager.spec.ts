import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-031 (RF-RES-05).
test.use({
  pages: {
    '/um': '<title>Pagina um</title><body>um</body>',
    '/dois': '<title>Pagina dois</title><body>dois</body>',
    '/segredo': '<title>Segredo</title><body>privado</body>',
  },
});

/** Shift+Esc pela UI, como tecla de verdade: o atalho é lido no principal. */
async function pressShiftEscape(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().startsWith('glove://ui/'));
    if (!ui) throw new Error('UI não encontrada.');
    ui.focus();
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape', modifiers: ['shift'] });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape', modifiers: ['shift'] });
  });
}

const taskPage = (ui: Page) => ui.getByRole('main', { name: 'Gerenciador de tarefas' });
const row = (ui: Page, name: string) => taskPage(ui).getByRole('row', { name: new RegExp(name) });

test('Shift+Esc mostra memória das abas, suspende e fecha', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: 'Pagina um' })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: 'Nova guia', selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(ui.getByRole('tab', { name: 'Pagina dois' })).toBeVisible();

  await pressShiftEscape(app);
  await expect(taskPage(ui)).toBeVisible();
  await expect(row(ui, 'Pagina um')).toContainText(/\d+ MB/);
  await expect(row(ui, 'Navegador')).toContainText(/\d+ MB/);
  // A aba em uso não pode ser suspensa: ela acordaria na hora.
  await expect(row(ui, 'Pagina dois').getByRole('button', { name: /Suspender/ })).toHaveCount(0);

  await row(ui, 'Pagina um').getByRole('button', { name: 'Suspender Pagina um' }).click();
  await expect(row(ui, 'Pagina um')).toContainText('Suspensa');
  await expect(row(ui, 'Pagina um')).toContainText('—');
  await expect(ui.getByRole('tab', { name: 'Pagina um' })).toHaveAttribute(
    'data-suspended',
    'true',
  );

  await row(ui, 'Pagina um').getByRole('button', { name: 'Fechar Pagina um' }).click();
  await expect(row(ui, 'Pagina um')).toHaveCount(0);
  await expect(ui.getByRole('tab', { name: 'Pagina um' })).toHaveCount(0);

  await ui.keyboard.press('Escape');
  await expect(taskPage(ui)).toBeHidden();
});

test('de uma janela normal, a aba privada aparece sem título', async ({
  glove: { app, ui },
  server,
}) => {
  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/segredo'));
  await expect(privateUi.getByRole('tab', { name: 'Segredo' })).toBeVisible();

  await ui.getByRole('button', { name: 'Configurações' }).click();
  await ui
    .getByRole('main', { name: 'Configurações' })
    .getByRole('button', { name: 'Gerenciador de tarefas' })
    .click();
  await expect(row(ui, 'Aba privada')).toBeVisible();
  await expect(taskPage(ui)).not.toContainText('Segredo');
});
