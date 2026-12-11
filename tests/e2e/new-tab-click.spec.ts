import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-153: Ctrl+clique e clique do meio abrem em nova aba nos favoritos, no histórico e nos sites
// da nova guia, sem fechar a lista nem trocar de aba. O clique normal continua abrindo na aba atual.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title><body>gatos</body>',
    '/cachorros': '<title>Cachorros</title><body>cachorros</body>',
  },
});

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

const historyPage = (ui: Page) => ui.getByRole('main', { name: 'Histórico' });

test('CA-01/CA-02/CA-03: no histórico, clique do meio e Ctrl+clique abrem em nova aba e a lista fica', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/cachorros'));
  await expect(ui.getByRole('tab', { name: /^Cachorros/ })).toBeVisible();
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await pressCtrlH(app, '/gatos');
  const entry = historyPage(ui).getByRole('button', { name: /^Cachorros/ });

  await entry.click({ button: 'middle' });
  // A aba de fundo só carrega quando o usuário vai para ela (FEAT-102): conta as abas.
  await expect(ui.getByRole('tab')).toHaveCount(2);
  await expect(historyPage(ui)).toBeVisible();
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/, selected: true })).toBeVisible();

  await entry.click({ modifiers: ['ControlOrMeta'] });
  await expect(ui.getByRole('tab')).toHaveCount(3);
  await expect(historyPage(ui)).toBeVisible();

  // CA-02: o clique normal continua abrindo na aba atual e fecha o histórico.
  await entry.click();
  await expect(historyPage(ui)).toBeHidden();
  await expect(ui.getByRole('tab')).toHaveCount(3);
  await expect(ui.getByRole('tab', { name: /^Cachorros/, selected: true })).toBeVisible();
});

test('CA-04: nos favoritos, Ctrl+Enter no favorito focado abre em nova aba', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Favoritar esta página' }).click();
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).click();
  const page = ui.getByRole('main', { name: 'Favoritos' });
  const bookmark = page.getByRole('button', { name: /^Gatos pretos/ });

  await bookmark.focus();
  await bookmark.press('ControlOrMeta+Enter');
  await expect(ui.getByRole('tab')).toHaveCount(2);
  await expect(page).toBeVisible();

  await bookmark.click({ button: 'middle' });
  await expect(ui.getByRole('tab')).toHaveCount(3);
  await expect(page).toBeVisible();
});

test('CA-05: na nova guia, o clique do meio num site abre em nova aba e a nova guia fica', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos', 'videos.test'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia' }).click();
  await expect(ui.getByRole('tab', { name: /Nova guia/, selected: true })).toBeVisible();
  const site = ui
    .getByRole('list', { name: 'Sites mais visitados' })
    .getByRole('button', { name: /videos\.test/ })
    .first();

  await site.click({ button: 'middle' });
  await expect(ui.getByRole('tab')).toHaveCount(3);
  await expect(ui.getByRole('tab', { name: /Nova guia/, selected: true })).toBeVisible();
  await expect(ui.getByRole('list', { name: 'Sites mais visitados' })).toBeVisible();
});
