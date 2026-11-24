import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-019.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title><body style="background:#fff">gatos</body>',
    '/caes': '<title>Cães felizes</title><body style="background:#fff">cães</body>',
    '/segredo': '<title>Página privada</title><body style="background:#fff">segredo</body>',
  },
});

const historyPage = (ui: Page) => ui.getByRole('main', { name: 'Histórico' });
const entry = (ui: Page, title: string) =>
  historyPage(ui).getByRole('button', { name: new RegExp(`^${title}`) });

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

test('CA-01..CA-04: grava as visitas, busca, abre, remove e apaga tudo', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await navigate(ui, server.url('/caes'));
  await expect(ui.getByRole('tab', { name: /^Cães felizes/ })).toBeVisible();

  // CA-01: Ctrl+H na página abre o histórico, com as duas páginas em "Hoje".
  await pressCtrlH(app, '/caes');
  await expect(historyPage(ui)).toBeVisible();
  const today = historyPage(ui).getByRole('region', { name: 'Hoje' });
  await expect(today.getByRole('listitem')).toHaveCount(2);
  await expect(today.getByRole('listitem').first()).toContainText('Cães felizes');

  // CA-02: a busca olha o título e o endereço.
  const search = historyPage(ui).getByRole('searchbox', { name: 'Buscar no histórico' });
  await search.fill('gatos');
  await expect(historyPage(ui).getByRole('listitem')).toHaveCount(1);
  await search.fill('/caes');
  await expect(historyPage(ui).getByRole('listitem')).toHaveCount(1);
  await expect(entry(ui, 'Cães felizes')).toBeVisible();
  await search.fill('não existe');
  await expect(historyPage(ui).getByText('Nenhuma página encontrada.')).toBeVisible();
  await search.fill('');

  // CA-03: clicar abre a página na aba e fecha o histórico.
  await entry(ui, 'Gatos pretos').click();
  await expect(historyPage(ui)).toBeHidden();
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();

  // CA-04: remover um item e depois apagar tudo, com confirmação.
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  await historyPage(ui).getByRole('button', { name: 'Remover Cães felizes do histórico' }).click();
  await expect(entry(ui, 'Cães felizes')).toBeHidden();
  await expect(historyPage(ui).getByRole('listitem')).toHaveCount(1);

  await historyPage(ui).getByRole('button', { name: 'Apagar todo o histórico' }).click();
  await historyPage(ui).getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(historyPage(ui).getByText('Nenhuma página no histórico ainda.')).toBeVisible();

  // Esc fecha; reabrir confirma que nada voltou.
  await ui.keyboard.press('Escape');
  await expect(historyPage(ui)).toBeHidden();
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(historyPage(ui).getByText('Nenhuma página no histórico ainda.')).toBeVisible();
});

test('CA-07: a janela privada não grava histórico', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();

  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/segredo'));
  await expect(privateUi.getByRole('tab', { name: /^Página privada/ })).toBeVisible();

  await privateUi.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(
    historyPage(privateUi).getByText('Esta janela é privada', { exact: false }),
  ).toBeVisible();
  await expect(entry(privateUi, 'Gatos pretos')).toBeVisible();
  await expect(entry(privateUi, 'Página privada')).toHaveCount(0);

  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(entry(ui, 'Gatos pretos')).toBeVisible();
  await expect(historyPage(ui).getByRole('listitem')).toHaveCount(1);
});
