import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-141: menu do botão direito nos favoritos e no histórico. O tor falso (tests/fixtures)
// responde ele mesmo a qualquer site, com o título `tor:<host>|…`.
const work = mkdtempSync(join(tmpdir(), 'glove-e2e-link-menu-'));
const control = join(work, 'control');
process.env.FAKE_TOR_CONTROL = control;
process.env.FAKE_TOR_DELAY_MS = '200';

test.use({
  launchArgs: [`--glove-test-tor=${resolve(__dirname, '../fixtures/fake-tor.mjs')}`],
  pages: {
    '/gatos': '<title>Gatos pretos</title><body style="background:#fff">gatos</body>',
  },
});

test.beforeEach(() => {
  writeFileSync(control, 'ok');
});

test.afterAll(() => {
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** O menu nativo não aparece para o Playwright: o teste guarda o menu montado no principal. */
async function stubMenu(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu = this;
    };
  });
}

/** Os itens do último menu, e escolhe `label` nele. */
async function menuLabels(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(
    () => (globalThis as { lastMenu?: Electron.Menu }).lastMenu?.items.map((i) => i.label) ?? [],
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

/** Ctrl+H como tecla de verdade, com o foco na página da aba: o atalho é lido no principal. */
async function pressCtrlH(app: ElectronApplication, path: string): Promise<void> {
  await app.evaluate(({ webContents }, suffix) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
    if (!page) throw new Error(`Página ${suffix} não encontrada.`);
    page.focus();
    page.sendInputEvent({ type: 'keyDown', keyCode: 'H', modifiers: ['control'] });
    page.sendInputEvent({ type: 'keyUp', keyCode: 'H', modifiers: ['control'] });
  }, path);
}

async function torWindows(app: ElectronApplication): Promise<Page[]> {
  const found: Page[] = [];
  for (const candidate of app.windows()) {
    if ((await candidate.getByTestId('tor-badge').count()) > 0) found.push(candidate);
  }
  return found;
}

test('CA-01/CA-04: o histórico abre a entrada na janela Tor pelo botão direito', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenu(app);
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await pressCtrlH(app, '/gatos');
  const entry = ui
    .getByRole('main', { name: 'Histórico' })
    .getByRole('button', { name: /^Gatos pretos/ });
  await entry.click({ button: 'right' });

  await expect
    .poll(() => menuLabels(app))
    .toEqual([
      'Abrir link em nova aba',
      'Abrir link em janela privada',
      'Abrir link na janela Tor',
      'Copiar endereço do link',
    ]);
  await choose(app, 'Abrir link na janela Tor');
  await expect.poll(async () => (await torWindows(app)).length).toBe(1);
  const [torUi] = await torWindows(app);
  if (!torUi) throw new Error('A janela Tor não abriu.');
  await expect(torUi.getByRole('tab', { name: /^tor:127\.0\.0\.1\|/ })).toBeVisible({
    timeout: 15_000,
  });
  // A janela normal continua com o histórico e a aba que já tinha.
  await expect(ui.getByRole('tab')).toHaveCount(1);
});

test('CA-01: o favorito abre em nova aba e copia o endereço pelo botão direito', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenu(app);
  await navigate(ui, server.url('/gatos?utm_source=teste'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Favoritar esta página' }).click();
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).click();
  const bookmark = ui
    .getByRole('main', { name: 'Favoritos' })
    .getByRole('button', { name: /^Gatos pretos/ });

  await bookmark.click({ button: 'right' });
  await expect.poll(() => menuLabels(app)).toContain('Abrir link em nova aba');
  await choose(app, 'Abrir link em nova aba');
  // A aba de fundo só carrega quando o usuário vai para ela (FEAT-102): conta as abas.
  await expect(ui.getByRole('tab')).toHaveCount(2);

  // A tecla de menu no favorito focado abre o mesmo menu (acessibilidade de teclado).
  await bookmark.focus();
  await bookmark.press('Shift+F10');
  await expect.poll(() => menuLabels(app)).toContain('Copiar endereço do link');
  await choose(app, 'Copiar endereço do link');
  const copied = await app.evaluate(({ clipboard }) => clipboard.readText());
  expect(copied).toBe(server.url('/gatos'));
});
