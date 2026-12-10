import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-148. Títulos sem letras de "Fechar" e "Nova guia", para achar a aba pelo começo do nome.
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
  },
});

const tab = (ui: Page, title: string) => ui.getByRole('tab', { name: new RegExp(`^${title}$`) });
const order = (ui: Page) => ui.locator('.tab .tab-label').allTextContents();

/** As UIs das janelas normais abertas (sem o aviso de janela privada). */
async function normalWindows(app: ElectronApplication): Promise<Page[]> {
  const pages: Page[] = [];
  for (const page of app.windows()) {
    if (page.isClosed() || !page.url().endsWith('/index.html')) continue;
    if ((await page.getByTestId('private-badge').count()) === 0) pages.push(page);
  }
  return pages;
}

/** A tecla como evento de verdade na UI da janela: os atalhos são lidos no principal. */
async function press(app: ElectronApplication, ui: Page, keyCode: string, shift = false) {
  const window = await app.browserWindow(ui);
  await window.evaluate(
    (target: Electron.BrowserWindow, { keyCode, shift }) => {
      const modifiers: ('control' | 'shift')[] = shift ? ['control', 'shift'] : ['control'];
      target.webContents.focus();
      target.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
      target.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    },
    { keyCode, shift },
  );
}

/** Ctrl+N na janela `ui`; devolve a UI da janela normal nova. */
async function openNormalWindow(app: ElectronApplication, ui: Page): Promise<Page> {
  const known = new Set(app.windows());
  await press(app, ui, 'N');
  let opened: Page | undefined;
  await expect
    .poll(async () => {
      opened = (await normalWindows(app)).find((page) => !known.has(page));
      return opened !== undefined;
    })
    .toBe(true);
  if (!opened) throw new Error('A janela normal não abriu.');
  await expect(opened.getByRole('tab', { name: /^Nova guia/ })).toBeVisible();
  return opened;
}

/** Abre `/um` e `/dois` em duas abas da janela, com "Dois" na frente. */
async function openTwoPages(ui: Page, url: (path: string) => string): Promise<void> {
  await navigate(ui, url('/um'));
  await expect(tab(ui, 'Um')).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, url('/dois'));
  await expect(tab(ui, 'Dois')).toBeVisible();
}

/** Fecha como o botão X da janela: o `close` do principal guarda as abas dela. */
async function closeWindow(app: ElectronApplication, ui: Page): Promise<void> {
  const window = await app.browserWindow(ui);
  await window.evaluate((target: Electron.BrowserWindow) => {
    target.close();
  });
  await expect.poll(() => ui.isClosed()).toBe(true);
}

/** Guarda o menu nativo em vez de mostrá-lo, para o teste ler e clicar nos itens. */
async function captureMenus(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu = this;
    };
  });
}

/** Os rótulos da lista "Abas fechadas recentemente" do último menu, e clica em `wanted`. */
function chooseRecentlyClosed(app: ElectronApplication, wanted: string): Promise<string[]> {
  return app.evaluate((_electron, label) => {
    const menu = (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu;
    const list = menu?.items.find((item) => item.label === 'Abas fechadas recentemente');
    const items = list?.submenu?.items ?? [];
    items.find((item) => item.label === label)?.click();
    return items.map((item) => item.label);
  }, wanted);
}

test('CA-01/CA-02/CA-03: Ctrl+N abre uma janela normal; Ctrl+Shift+T traz de volta a que fechou', async ({
  glove: { app, ui },
  server,
}) => {
  const second = await openNormalWindow(app, ui);
  await expect(second).toHaveTitle('Glove Browser');
  await openTwoPages(second, (path) => server.url(path));
  await closeWindow(app, second);
  await expect.poll(async () => (await normalWindows(app)).length).toBe(1);

  // A primeira janela não tem aba fechada: o atalho reabre a janela inteira.
  await press(app, ui, 'T', true);
  let reopened: Page | undefined;
  await expect
    .poll(async () => {
      reopened = (await normalWindows(app)).find((page) => page !== ui);
      return reopened !== undefined;
    })
    .toBe(true);
  if (!reopened) throw new Error('A janela não reabriu.');
  const back = reopened;
  await expect.poll(() => order(back)).toEqual(['Um', 'Dois']);
  await expect(tab(back, 'Dois')).toHaveAttribute('aria-selected', 'true');
  // A janela que voltou não continua na lista: o atalho de novo não abre outra.
  await press(app, ui, 'T', true);
  await expect.poll(async () => (await normalWindows(app)).length).toBe(2);
  await expect.poll(() => order(ui)).toEqual(['Nova guia']);
});

test('CA-04: o menu da aba lista a janela fechada e a reabre', async ({
  glove: { app, ui },
  server,
}) => {
  await captureMenus(app);
  const second = await openNormalWindow(app, ui);
  await openTwoPages(second, (path) => server.url(path));
  await closeWindow(app, second);

  await tab(ui, 'Nova guia').click({ button: 'right' });
  await expect
    .poll(() => chooseRecentlyClosed(app, 'Janela com 2 abas: Dois'))
    .toEqual(['Janela com 2 abas: Dois']);
  await expect.poll(async () => (await normalWindows(app)).length).toBe(2);

  await tab(ui, 'Nova guia').click({ button: 'right' });
  await expect.poll(() => chooseRecentlyClosed(app, '')).toEqual([]);
});

test('CA-05: "Nova janela" no menu da aba abre uma janela normal', async ({
  glove: { app, ui },
}) => {
  await captureMenus(app);
  await tab(ui, 'Nova guia').click({ button: 'right' });
  await app.evaluate(() => {
    const menu = (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu;
    menu?.items.find((item) => item.label === 'Nova janela (Ctrl+N)')?.click();
  });
  await expect.poll(async () => (await normalWindows(app)).length).toBe(2);
});

test('CA-06: a janela privada não reabre a janela normal fechada', async ({
  glove: { app, ui },
  server,
}) => {
  const second = await openNormalWindow(app, ui);
  await openTwoPages(second, (path) => server.url(path));
  await closeWindow(app, second);
  const privateUi = await openPrivateWindow(app, ui);
  await press(app, privateUi, 'T', true);
  // Meio segundo para uma janela que abrisse errado aparecer.
  await privateUi.waitForTimeout(500);
  expect(await normalWindows(app)).toHaveLength(1);
  // A janela continuou na lista: a normal ainda a reabre.
  await press(app, ui, 'T', true);
  await expect.poll(async () => (await normalWindows(app)).length).toBe(2);
});
