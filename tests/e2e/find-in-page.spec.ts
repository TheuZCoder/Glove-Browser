import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-010. A página tem "glove" três vezes (uma em maiúsculas) e "luva" uma vez.
test.use({
  pages: {
    '/texto': `<title>Texto</title><body style="background:#fff">
      <p>glove um</p><p>GLOVE dois</p><p>glove tres</p><p>luva</p></body>`,
    '/outra': '<title>Outra</title><body>glove</body>',
  },
});

// O Ctrl+F vai por `sendInputEvent`, como uma tecla de verdade: o atalho é lido no principal
// (`before-input-event`), que não vê as teclas simuladas pelo Playwright.
const UI = '/index.html';

/** Ctrl+F com o foco no conteúdo cujo endereço termina em `path` (a UI ou a página da aba). */
async function pressCtrlF(app: ElectronApplication, path: string): Promise<void> {
  await app.evaluate(({ webContents }, suffix) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
    if (!page) throw new Error(`Página ${suffix} não encontrada.`);
    page.focus();
    page.sendInputEvent({ type: 'keyDown', keyCode: 'F', modifiers: ['control'] });
    page.sendInputEvent({ type: 'keyUp', keyCode: 'F', modifiers: ['control'] });
  }, path);
}

test('CA-01/CA-02/CA-03: Ctrl+F busca, conta e navega entre os resultados', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/texto'));
  await expect(ui.getByRole('tab', { name: 'Texto' })).toBeVisible();

  await pressCtrlF(app, UI);
  const field = ui.getByRole('textbox', { name: 'Buscar na página' });
  await expect(field).toBeFocused();
  const count = ui.getByTestId('find-count');

  await field.pressSequentially('glove');
  await expect(count).toHaveText('1 de 3');
  await field.press('Enter');
  await expect(count).toHaveText('2 de 3');
  await field.press('Enter');
  await expect(count).toHaveText('3 de 3');
  await field.press('Enter');
  await expect(count).toHaveText('1 de 3');
  await field.press('Shift+Enter');
  await expect(count).toHaveText('3 de 3');
  await ui.getByRole('button', { name: 'Resultado anterior (Shift+Enter)' }).click();
  await expect(count).toHaveText('2 de 3');

  await field.fill('xyz');
  await expect(count).toHaveText('Nenhum resultado');

  // CA-04: Esc fecha a barra.
  await field.press('Escape');
  await expect(field).toBeHidden();
});

test('CA-05: Ctrl+F com o foco na página também abre a busca', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/texto'));
  await expect(ui.getByRole('tab', { name: 'Texto' })).toBeVisible();
  await pressCtrlF(app, '/texto');
  await expect(ui.getByRole('textbox', { name: 'Buscar na página' })).toBeFocused();
});

test('CA-06: trocar de aba fecha a busca; na nova guia ela não abre', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/texto'));
  await expect(ui.getByRole('tab', { name: 'Texto' })).toBeVisible();
  await pressCtrlF(app, UI);
  const field = ui.getByRole('textbox', { name: 'Buscar na página' });
  await field.pressSequentially('luva');
  await expect(ui.getByTestId('find-count')).toHaveText('1 de 1');

  await ui.getByRole('button', { name: 'Nova guia' }).click();
  await expect(ui.getByRole('tab', { name: 'Nova guia', selected: true })).toBeVisible();
  await expect(field).toBeHidden();
  await pressCtrlF(app, UI);
  await expect(field).toBeHidden();
});
