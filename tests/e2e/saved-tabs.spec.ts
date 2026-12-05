import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-120 (RF-RES-20). Títulos sem letras de "Fechar" e "Nova guia".
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
  },
});

const tab = (ui: Page, title: string) => ui.getByRole('tab', { name: new RegExp(`^${title}$`) });

/**
 * Ctrl+Shift+G como tecla de verdade na UI: o atalho é lido no principal. `newest` manda para a
 * janela aberta por último (a privada).
 */
async function saveShortcut(app: ElectronApplication, newest = false): Promise<void> {
  await app.evaluate(({ webContents }, last) => {
    const uis = webContents
      .getAllWebContents()
      .filter((c) => c.getURL().endsWith('/index.html'))
      .sort((a, b) => a.id - b.id);
    const ui = last ? uis.at(-1) : uis[0];
    if (!ui) throw new Error('UI não encontrada.');
    ui.focus();
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'G', modifiers: ['control', 'shift'] });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'G', modifiers: ['control', 'shift'] });
  }, newest);
}

test('CA-01..CA-04: Ctrl+Shift+G guarda as abas, a lista abre uma ou todas e apaga', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(tab(ui, 'Um')).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(tab(ui, 'Dois')).toBeVisible();

  await saveShortcut(app);
  const page = ui.getByRole('main', { name: 'Abas guardadas' });
  await expect(page).toBeVisible();
  // As duas saíram da barra; sobra uma nova guia, e a janela continua aberta.
  await expect(tab(ui, 'Um')).toHaveCount(0);
  await expect(tab(ui, 'Dois')).toHaveCount(0);
  const group = page.getByRole('region', { name: /^Guardadas em .*, 2 abas$/ });
  await expect(group.getByRole('listitem')).toHaveCount(2);

  // Abrir uma: sai da lista e entra na barra, sem tirar a página do lugar.
  await group.getByRole('button', { name: /^Um/ }).click();
  await expect(tab(ui, 'Um')).toHaveCount(1);
  await expect(page.getByRole('region', { name: /, 1 aba$/ }).getByRole('listitem')).toHaveCount(1);

  // Guardar de novo faz um segundo grupo; "Abrir todas" esvazia só ele.
  await saveShortcut(app);
  await expect(page.getByRole('region')).toHaveCount(2);
  await page
    .getByRole('button', { name: /^Abrir todas: .*, 1 aba$/ })
    .first()
    .click();
  await expect(page.getByRole('region')).toHaveCount(1);
  await expect(ui.getByRole('tab', { name: /^(Um|Dois)$/ })).toHaveCount(1);

  // Apagar o grupo que sobrou deixa a lista vazia.
  await page.getByRole('button', { name: /^Apagar o grupo:/ }).click();
  await expect(page.getByText('Nenhuma aba guardada.')).toBeVisible();

  await page.getByRole('button', { name: 'Fechar abas guardadas' }).click();
  await expect(page).toBeHidden();
});

test('CA-05: a janela privada não guarda abas', async ({ glove: { app, ui }, server }) => {
  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/um'));
  await expect(tab(privateUi, 'Um')).toBeVisible();

  await saveShortcut(app, true);
  // A lista abre, explica que esta janela não guarda, e a aba continua na barra.
  const page = privateUi.getByRole('main', { name: 'Abas guardadas' });
  await expect(page).toContainText('Esta janela é privada');
  await expect(page.getByText('Nenhuma aba guardada.')).toBeVisible();
  await expect(tab(privateUi, 'Um')).toBeVisible();
});
