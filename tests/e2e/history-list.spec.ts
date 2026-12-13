import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-158: lista de páginas do botão Voltar e do botão Avançar.
test.use({
  pages: {
    '/um': '<title>Página um</title><body style="background:#fff">1</body>',
    '/dois': '<title>Página dois</title><body style="background:#fff">2</body>',
    '/tres': '<title>Página três</title><body style="background:#fff">3</body>',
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

/** Os rótulos do último menu; `null` se nenhum menu apareceu. */
async function menuLabels(app: ElectronApplication): Promise<string[] | null> {
  return app.evaluate(
    () =>
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu?.items
        .filter((item) => item.type !== 'separator')
        .map((item) => item.label) ?? null,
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

async function visit(ui: Page, address: string, title: string): Promise<void> {
  await navigate(ui, address);
  await expect(ui.getByRole('tab', { name: new RegExp(`^${title}`) })).toBeVisible();
}

const ALL_HISTORY = 'Mostrar todo o histórico (Ctrl+H)';

test('CA-01/CA-02/CA-03: o botão direito no Voltar lista as páginas e pula direto para uma', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenu(app);
  await visit(ui, server.url('/um'), 'Página um');
  await visit(ui, server.url('/dois'), 'Página dois');
  await visit(ui, server.url('/tres'), 'Página três');

  await ui.getByRole('button', { name: 'Voltar', exact: true }).click({ button: 'right' });
  await expect.poll(() => menuLabels(app)).toEqual(['Página dois', 'Página um', ALL_HISTORY]);
  await choose(app, 'Página um');
  await expect(ui.getByRole('tab', { name: /^Página um/ })).toBeVisible();

  // Agora as duas páginas estão para a frente, na ordem em que vieram.
  await ui.getByRole('button', { name: 'Avançar', exact: true }).click({ button: 'right' });
  await expect.poll(() => menuLabels(app)).toEqual(['Página dois', 'Página três', ALL_HISTORY]);
  await choose(app, 'Página três');
  await expect(ui.getByRole('tab', { name: /^Página três/ })).toBeVisible();
});

test('CA-07/CA-06: segurar o Voltar abre a lista sem voltar, e dela se chega ao histórico', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenu(app);
  await visit(ui, server.url('/um'), 'Página um');
  await visit(ui, server.url('/dois'), 'Página dois');

  const back = ui.getByRole('button', { name: 'Voltar', exact: true });
  await back.hover();
  await ui.mouse.down();
  await expect.poll(() => menuLabels(app)).toEqual(['Página um', ALL_HISTORY]);
  await ui.mouse.up();
  // O clique que terminou o gesto não voltou a página.
  await expect(ui.getByRole('tab', { name: /^Página dois/ })).toBeVisible();

  await choose(app, ALL_HISTORY);
  await expect(ui.getByRole('main', { name: 'Histórico' })).toBeVisible();
});

test('CA-08: um clique rápido no Voltar continua só voltando uma página', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenu(app);
  await visit(ui, server.url('/um'), 'Página um');
  await visit(ui, server.url('/dois'), 'Página dois');
  await ui.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Página um/ })).toBeVisible();
  expect(await menuLabels(app)).toBeNull();
});
