import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-015. Três abas com títulos A, B e C, nessa ordem. O nome acessível da aba também
// tem "Fechar ...", então a busca pela aba olha só o começo do nome.
test.use({
  pages: {
    '/a': '<title>A</title><body>a</body>',
    '/b': '<title>B</title><body>b</body>',
    '/c': '<title>C</title><body>c</body>',
  },
});

/** Títulos das abas, da esquerda para a direita. */
const order = (ui: Page) => ui.locator('.tab .tab-label').allTextContents();
const tab = (ui: Page, title: string) => ui.getByRole('tab', { name: new RegExp(`^${title} `) });
const activeTitle = (ui: Page) => ui.locator('.tab.selected .tab-label').textContent();

async function openThreeTabs(ui: Page, url: (path: string) => string): Promise<void> {
  await navigate(ui, url('/a'));
  await expect(tab(ui, 'A')).toBeVisible();
  for (const name of ['B', 'C']) {
    await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
    await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
    await navigate(ui, url(`/${name.toLowerCase()}`));
    await expect(tab(ui, name)).toBeVisible();
  }
}

/**
 * Atalho como tecla de verdade, no conteúdo que tem o foco (a página da aba ou, se nenhuma,
 * a UI): o atalho é lido no principal (`before-input-event`), que não vê as teclas simuladas
 * pelo Playwright.
 */
async function pressInPage(
  app: ElectronApplication,
  keyCode: string,
  modifiers: ('control' | 'shift')[],
): Promise<void> {
  await app.evaluate(
    ({ webContents }, { keyCode, modifiers }) => {
      const page = webContents
        .getAllWebContents()
        .find((contents) => contents.getURL().startsWith('http') && contents.isFocused());
      const target =
        page ?? webContents.getAllWebContents().find((c) => c.getURL().endsWith('/index.html'));
      if (!target) throw new Error('Nenhum conteúdo para receber a tecla.');
      target.focus();
      target.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
      target.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    },
    { keyCode, modifiers },
  );
}

test('CA-01: Ctrl+Tab e Ctrl+Shift+Tab alternam as abas, dando a volta', async ({
  glove: { app, ui },
  server,
}) => {
  await openThreeTabs(ui, (path) => server.url(path));
  expect(await activeTitle(ui)).toBe('C');

  await pressInPage(app, 'Tab', ['control']);
  await expect.poll(() => activeTitle(ui)).toBe('A');
  await pressInPage(app, 'Tab', ['control', 'shift']);
  await expect.poll(() => activeTitle(ui)).toBe('C');
  await pressInPage(app, 'PageUp', ['control']);
  await expect.poll(() => activeTitle(ui)).toBe('B');
});

test('CA-02: arrastar uma aba muda a ordem e mantém a aba ativa', async ({
  glove: { ui },
  server,
}) => {
  await openThreeTabs(ui, (path) => server.url(path));

  const tabC = tab(ui, 'C');
  const tabA = tab(ui, 'A');
  await tabC.dragTo(tabA, { targetPosition: { x: 4, y: 10 } });
  await expect.poll(() => order(ui)).toEqual(['C', 'A', 'B']);
  expect(await activeTitle(ui)).toBe('C');

  // Para a direita da última aba.
  const box = await tab(ui, 'B').boundingBox();
  if (!box) throw new Error('Aba B sem posição.');
  await tab(ui, 'A').dragTo(tab(ui, 'B'), {
    targetPosition: { x: box.width - 4, y: 10 },
  });
  await expect.poll(() => order(ui)).toEqual(['C', 'B', 'A']);
});

test('CA-03: Ctrl+Shift+PageUp/PageDown move a aba ativa', async ({
  glove: { app, ui },
  server,
}) => {
  await openThreeTabs(ui, (path) => server.url(path));
  await pressInPage(app, 'PageUp', ['control', 'shift']);
  await expect.poll(() => order(ui)).toEqual(['A', 'C', 'B']);
  await pressInPage(app, 'PageUp', ['control', 'shift']);
  await expect.poll(() => order(ui)).toEqual(['C', 'A', 'B']);
  // Na ponta, não dá a volta.
  await pressInPage(app, 'PageUp', ['control', 'shift']);
  await pressInPage(app, 'PageDown', ['control', 'shift']);
  await expect.poll(() => order(ui)).toEqual(['A', 'C', 'B']);
});

test('CA-04: o botão do meio fecha a aba', async ({ glove: { ui }, server }) => {
  await openThreeTabs(ui, (path) => server.url(path));
  await tab(ui, 'A').click({ button: 'middle' });
  await expect.poll(() => order(ui)).toEqual(['B', 'C']);
  expect(await activeTitle(ui)).toBe('C');
});
