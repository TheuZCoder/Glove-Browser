import type { ElectronApplication, Page } from '@playwright/test';
import { violations } from './axe-audit';
import { useAppearance } from './emulate-appearance';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-161: os atalhos que a mão traz de outros navegadores (Ctrl+J, Ctrl+Shift+Delete, Alt+D, F6).

test.use({ pages: { '/a': '<title>A</title><input aria-label="campo">' } });

type Modifier = 'control' | 'shift' | 'alt';

/**
 * Tecla de verdade na página da frente (ou na UI, com `target: 'ui'`): o principal lê os atalhos
 * em `before-input-event`, que não vê as teclas simuladas pelo Playwright.
 */
async function press(
  app: ElectronApplication,
  keyCode: string,
  modifiers: Modifier[] = [],
  target: 'page' | 'ui' = 'page',
): Promise<void> {
  await app.evaluate(
    ({ BrowserWindow }, { keyCode, modifiers, target }) => {
      const [window] = BrowserWindow.getAllWindows();
      const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
      const contents = target === 'ui' ? window?.webContents : page?.webContents;
      contents?.focus();
      contents?.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
      contents?.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    },
    { keyCode, modifiers, target },
  );
}

async function openPage(app: ElectronApplication, ui: Page, url: string): Promise<void> {
  await navigate(ui, url);
  await expect(ui.getByRole('tab', { name: /^A$/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
}

const downloads = (ui: Page) => ui.getByRole('dialog', { name: 'Downloads' });

test('CA-01: Ctrl+J abre a lista de downloads vazia, com o foco nela', async ({
  glove: { app, ui },
  server,
}) => {
  await openPage(app, ui, server.url('/a'));
  // Sem download na sessão, o botão não existe: antes, não havia como abrir a lista.
  await expect(ui.getByRole('button', { name: 'Downloads' })).toBeHidden();

  await press(app, 'J', ['control']);

  await expect(downloads(ui)).toBeVisible();
  await expect(downloads(ui)).toContainText('Nenhum download nesta sessão.');
  await expect(downloads(ui).getByRole('button', { name: 'Fechar downloads' })).toBeFocused();
  await expect(downloads(ui).getByRole('button', { name: 'Limpar lista' })).toBeHidden();

  // Esc fecha, e sem download o botão volta a sumir.
  await ui.keyboard.press('Escape');
  await expect(downloads(ui)).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Downloads' })).toBeHidden();
});

test('CA-02: Ctrl+Shift+Delete abre as configurações em "Limpar dados"', async ({
  glove: { app, ui },
  server,
}) => {
  await openPage(app, ui, server.url('/a'));

  await press(app, 'Delete', ['control', 'shift']);

  const settings = ui.getByRole('main', { name: 'Configurações' });
  await expect(settings).toBeVisible();
  const title = settings.getByRole('heading', { name: 'Limpar dados de navegação', level: 3 });
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  // A navegação lateral marca a seção onde se chegou.
  await expect(
    settings
      .getByRole('navigation', { name: 'Seções das configurações' })
      .getByRole('button', { name: 'Limpar dados de navegação' }),
  ).toHaveAttribute('aria-current', 'location');
});

test('CA-03: com as configurações abertas numa busca, o atalho limpa a busca e vai à seção', async ({
  glove: { app, ui },
}) => {
  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  const settings = ui.getByRole('main', { name: 'Configurações' });
  await settings.getByRole('searchbox', { name: 'Buscar nas configurações' }).fill('proxy');
  await expect(settings.getByRole('heading', { name: 'Limpar dados de navegação' })).toBeHidden();

  await press(app, 'Delete', ['control', 'shift'], 'ui');

  await expect(settings.getByRole('searchbox', { name: 'Buscar nas configurações' })).toHaveValue(
    '',
  );
  await expect(
    settings.getByRole('heading', { name: 'Limpar dados de navegação', level: 3 }),
  ).toBeFocused();
});

test('CA-04: o botão de configurações continua abrindo no topo depois do atalho', async ({
  glove: { app, ui },
}) => {
  await press(app, 'Delete', ['control', 'shift'], 'ui');
  const settings = ui.getByRole('main', { name: 'Configurações' });
  await expect(
    settings.getByRole('heading', { name: 'Limpar dados de navegação', level: 3 }),
  ).toBeFocused();
  await ui.keyboard.press('Escape');
  await expect(settings).toBeHidden();

  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  await expect(settings).toBeVisible();
  expect(await settings.evaluate((main) => main.scrollTop)).toBe(0);
});

for (const [name, keyCode, modifiers] of [
  ['Alt+D', 'D', ['alt']],
  ['F6', 'F6', []],
] as const) {
  test(`CA-05: ${name} na página leva o foco à barra de endereço`, async ({
    glove: { app, ui },
    server,
  }) => {
    await openPage(app, ui, server.url('/a'));

    await press(app, keyCode, [...modifiers]);

    await expect(ui.getByRole('combobox', { name: 'Barra de endereço' })).toBeFocused();
  });
}

for (const appearance of ['light', 'dark'] as const) {
  test(`CA-06: lista de downloads vazia sem violações no tema ${appearance}`, async ({
    glove: { app, ui },
  }) => {
    await useAppearance(ui, appearance);
    await press(app, 'J', ['control'], 'ui');
    await expect(downloads(ui)).toBeVisible();
    expect(await violations(ui)).toEqual([]);
  });
}
