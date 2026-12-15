import type { ElectronApplication, Page } from '@playwright/test';
import { BOOKMARKS_BAR_HEIGHT, CHROME_HEIGHT } from '../../src/contracts/layout';
import { violations } from './axe-audit';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-162: barra de favoritos.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title><body style="background:#fff">gatos</body>',
    '/caes': '<title>Cães</title><body style="background:#fff">cães</body>',
  },
});

const bar = (ui: Page) => ui.getByRole('navigation', { name: 'Barra de favoritos' });

/** Uma tecla de verdade na página da aba: os atalhos são lidos no principal. */
async function pressInPage(
  app: ElectronApplication,
  path: string,
  keyCode: string,
  modifiers: ('control' | 'shift')[],
): Promise<void> {
  await app.evaluate(
    ({ webContents }, { suffix, key, keys }) => {
      const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
      if (!page) throw new Error(`Página ${suffix} não encontrada.`);
      page.focus();
      page.sendInputEvent({ type: 'keyDown', keyCode: key, modifiers: keys });
      page.sendInputEvent({ type: 'keyUp', keyCode: key, modifiers: keys });
    },
    { suffix: path, key: keyCode, keys: modifiers },
  );
}

function pageTop(app: ElectronApplication): Promise<number> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    return window?.contentView.children[0]?.getBounds().y ?? -1;
  });
}

test('CA-01..CA-04, CA-07: liga com Ctrl+Shift+B, mostra o favorito novo e abre com um clique', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  // CA-01: desligada por padrão; a página fica onde sempre ficou.
  await expect(bar(ui)).toHaveCount(0);
  await expect.poll(() => pageTop(app)).toBe(CHROME_HEIGHT);

  // CA-02 e CA-07: o atalho liga a barra, que pede o primeiro favorito; a página desce.
  await pressInPage(app, '/gatos', 'B', ['control', 'shift']);
  await expect(bar(ui)).toBeVisible();
  await expect(bar(ui)).toContainText('Favorite um site com Ctrl+D');
  await expect.poll(() => pageTop(app)).toBe(CHROME_HEIGHT + BOOKMARKS_BAR_HEIGHT);
  const box = await bar(ui).boundingBox();
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBeLessThanOrEqual(
    CHROME_HEIGHT + BOOKMARKS_BAR_HEIGHT,
  );

  // CA-03: o favorito aparece na barra sem reabrir a janela.
  await pressInPage(app, '/gatos', 'D', ['control']);
  const item = bar(ui).getByRole('button', { name: /^Gatos pretos/ });
  await expect(item).toBeVisible();
  await expect(bar(ui)).not.toContainText('Favorite um site com Ctrl+D');
  expect(await violations(ui)).toEqual([]);

  // CA-04: um clique abre na aba ativa; o clique do meio abre em nova aba de fundo.
  await navigate(ui, server.url('/caes'));
  await expect(ui.getByRole('tab', { name: /^Cães/ })).toBeVisible();
  await item.click();
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await expect(ui.getByRole('tab')).toHaveCount(1);
  await item.click({ button: 'middle' });
  await expect(ui.getByRole('tab')).toHaveCount(2);

  // Desligar: a barra some e a página volta para cima.
  await pressInPage(app, '/gatos', 'B', ['control', 'shift']);
  await expect(bar(ui)).toHaveCount(0);
  await expect.poll(() => pageTop(app)).toBe(CHROME_HEIGHT);
});

test('CA-02: a opção nas configurações liga a barra', async ({ glove: { ui } }) => {
  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  const option = ui.getByRole('switch', { name: 'Barra de favoritos' });
  await expect(option).not.toBeChecked();
  await option.click();
  await expect(option).toBeChecked();
  await expect(bar(ui)).toBeVisible();
});
