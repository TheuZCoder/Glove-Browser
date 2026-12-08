import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-144: menu do botão direito na barra de endereço ("Colar e ir") e nos campos da interface.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title><body style="background:#fff">gatos</body>',
    '/caes': '<title>Cães fofos</title><body style="background:#fff">cães</body>',
  },
});

/** O menu nativo não aparece para o Playwright: o teste guarda o menu montado no principal. */
async function stubMenu(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu = this;
    };
  });
}

type ShownItem = { label: string; enabled: boolean };

async function menuItems(app: ElectronApplication): Promise<ShownItem[]> {
  return app.evaluate(
    () =>
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu?.items
        .filter((item) => item.type !== 'separator')
        .map((item) => ({ label: item.label, enabled: item.enabled })) ?? [],
  );
}

async function choose(app: ElectronApplication, label: string): Promise<void> {
  await app.evaluate((_electron, itemLabel) => {
    const menu = (globalThis as { lastMenu?: Electron.Menu }).lastMenu;
    const item = menu?.items.find((entry) => entry.label === itemLabel);
    if (!item) throw new Error(`Sem o item ${itemLabel}.`);
    (item.click as () => void)();
    delete (globalThis as { lastMenu?: Electron.Menu }).lastMenu;
  }, label);
}

async function copy(app: ElectronApplication, text: string): Promise<void> {
  await app.evaluate(async ({ clipboard }, value) => {
    await clipboard.writeText(value);
  }, text);
}

test('CA-01/CA-02: "Colar e ir" abre o endereço copiado na aba', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenu(app);
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  const caes = server.url('/caes');
  await copy(app, caes);

  await ui.getByLabel('Barra de endereço').click({ button: 'right' });
  await expect
    .poll(() => menuItems(app))
    .toEqual([
      { label: 'Recortar', enabled: true },
      { label: 'Copiar', enabled: true },
      { label: 'Colar', enabled: true },
      { label: `Colar e ir para ${caes.slice(0, 24)}…`, enabled: true },
      { label: 'Selecionar tudo', enabled: true },
    ]);
  await choose(app, `Colar e ir para ${caes.slice(0, 24)}…`);

  await expect(ui.getByRole('tab', { name: /^Cães fofos/ })).toBeVisible();
  await expect(ui.getByLabel('Barra de endereço')).toHaveValue(caes);
  await expect(ui.getByRole('tab')).toHaveCount(1);
});

test('CA-03/CA-04: texto vira "Colar e pesquisar"; sem nada copiado, colar fica desligado', async ({
  glove: { app, ui },
}) => {
  await stubMenu(app);
  const bar = ui.getByLabel('Barra de endereço');
  await copy(app, 'gatos\npretos');
  await bar.click({ button: 'right' });
  await expect
    .poll(async () => (await menuItems(app)).map((item) => item.label))
    .toContain('Colar e pesquisar "gatos pretos"');

  await copy(app, '');
  // A tecla de menu no campo focado abre o mesmo menu (acessibilidade de teclado).
  await bar.focus();
  await bar.press('Shift+F10');
  await expect
    .poll(() => menuItems(app))
    .toEqual([
      { label: 'Recortar', enabled: false },
      { label: 'Copiar', enabled: false },
      { label: 'Colar', enabled: false },
      { label: 'Colar e ir', enabled: false },
      { label: 'Selecionar tudo', enabled: false },
    ]);
});

test('CA-06: os campos da interface ganham o menu de edição e colam pelo mouse', async ({
  glove: { app, ui },
}) => {
  await stubMenu(app);
  await copy(app, 'gatos pretos');
  const search = ui.getByLabel('Pesquisar na web');
  await search.click({ button: 'right' });
  await expect
    .poll(async () => (await menuItems(app)).map((item) => item.label))
    .toEqual(['Desfazer', 'Refazer', 'Recortar', 'Copiar', 'Colar', 'Selecionar tudo']);
  await choose(app, 'Colar');
  await expect(search).toHaveValue('gatos pretos');
});
