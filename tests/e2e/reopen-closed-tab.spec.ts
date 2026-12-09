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

/** Os itens da lista "Abas fechadas recentemente" no último menu da aba, e escolhe `wanted`. */
async function chooseRecentlyClosed(app: ElectronApplication, wanted: string): Promise<string[]> {
  return app.evaluate((_electron, label) => {
    const menu = (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu;
    const list = menu?.items.find((item) => item.label === 'Abas fechadas recentemente');
    const items = list?.submenu?.items ?? [];
    items.find((item) => item.label === label)?.click();
    return items.map((item) => item.label);
  }, wanted);
}

test('CA-04/CA-05 (FEAT-147): o menu da aba lista as fechadas e reabre uma específica', async ({
  glove: { app, ui },
  server,
}) => {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu = this;
    };
  });
  // Cada página na sua aba; a guia nova só abre depois que a anterior mostrou o título.
  for (const [path, title] of [
    ['/um', 'Um'],
    ['/dois', 'Dois'],
    ['/tres', 'Tres'],
  ] as const) {
    await navigate(ui, server.url(path));
    await expect(tab(ui, title)).toBeVisible();
    await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
    await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  }
  await expect.poll(() => order(ui)).toEqual(['Um', 'Dois', 'Tres', 'Nova guia']);
  for (const title of ['Um', 'Dois', 'Tres']) {
    await ui
      .locator('.tab', { has: tab(ui, title) })
      .getByTitle(`Fechar ${title}`)
      .click();
  }
  await expect.poll(() => order(ui)).toEqual(['Nova guia']);

  await tab(ui, 'Nova guia').click({ button: 'right' });
  await expect.poll(() => chooseRecentlyClosed(app, 'Um')).toEqual(['Tres', 'Dois', 'Um']);
  // Só "Um" voltou, no lugar em que estava; as fechadas depois dela continuam na lista.
  await expect.poll(() => order(ui)).toEqual(['Um', 'Nova guia']);
  await expect(tab(ui, 'Um')).toHaveAttribute('aria-selected', 'true');

  await tab(ui, 'Um').click({ button: 'right' });
  await expect.poll(() => chooseRecentlyClosed(app, '')).toEqual(['Tres', 'Dois']);
});

test('CA-06 (FEAT-147): sem aba fechada, a lista fica desligada', async ({
  glove: { app, ui },
}) => {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu = this;
    };
  });
  await tab(ui, 'Nova guia').click({ button: 'right' });
  await expect
    .poll(() =>
      app.evaluate(() => {
        const menu = (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu;
        const list = menu?.items.find((item) => item.label === 'Abas fechadas recentemente');
        return list ? { enabled: list.enabled, submenu: Boolean(list.submenu) } : null;
      }),
    )
    .toEqual({ enabled: false, submenu: false });
});
