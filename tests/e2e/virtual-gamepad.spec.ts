import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';
import { clickInPage } from './page-input';

// FEAT-152: o controle virtual só existe nos sites ligados. A página do "jogo" pede o controle
// a cada 50 ms e escreve no título o que vê: se o `getGamepads` é o nativo, se há aviso do
// Glove e quantos controles e botões apertados existem.
const GAME = `<title>Jogo</title><body><script>
  const nativo = String(navigator.getGamepads).includes('[native code]');
  let conectado = false;
  addEventListener('gamepadconnected', () => { conectado = true; });
  setInterval(() => {
    const pads = navigator.getGamepads().filter(Boolean);
    const aviso = document.querySelector('glove-virtual-gamepad') !== null;
    const a = pads[0]?.buttons[0]?.pressed ? ' A' : '';
    document.title = 'Jogo ' + (nativo ? 'nativo' : 'glove') + (aviso ? ' aviso' : '') +
      ' pads:' + pads.length + (conectado ? ' conectado' : '') + a;
  }, 50);
</script></body>`;

test.use({ pages: { '/jogar': GAME } });

const tab = (ui: Page, name: RegExp) => ui.getByRole('tab', { name });

async function pressInPage(app: ElectronApplication, path: string, keyCode: string) {
  await app.evaluate(
    ({ webContents }, { suffix, key }) => {
      const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
      page?.sendInputEvent({ type: 'keyDown', keyCode: key });
    },
    { suffix: path, key: keyCode },
  );
}

test('CA-01..05: desligado não carrega nada; ligado, o aviso prende o mouse e Espaço é A', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/jogar', 'nuvem.test'));
  // CA-01: sem o site ligado, a página vê o `getGamepads` nativo e nenhum aviso.
  await expect(tab(ui, /^Jogo nativo pads:0$/)).toBeVisible();

  await ui.locator('.protection-button').click();
  const toggle = ui.getByRole('switch', { name: 'Controle virtual (mouse e teclado)' });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await ui.keyboard.press('Escape');

  // CA-02, CA-03: recarrega com o controle montado; a página pediu um, então o aviso aparece.
  await expect(tab(ui, /^Jogo glove aviso pads:0$/)).toBeVisible();

  // CA-04: o clique no aviso (no topo, no meio) prende o mouse e conecta o controle.
  const width = await ui.evaluate(() => window.innerWidth);
  await clickInPage(app, '/jogar', { x: Math.round(width / 2) - 80, y: 30 });
  await expect(tab(ui, /^Jogo glove pads:1 conectado$/)).toBeVisible();

  // CA-05: Espaço vira o botão A.
  await pressInPage(app, '/jogar', 'Space');
  await expect(tab(ui, /^Jogo glove pads:1 conectado A$/)).toBeVisible();
});

test('CA-10: ligado na janela normal, a privada não monta nem oferece o controle', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/jogar', 'nuvem.test'));
  await ui.locator('.protection-button').click();
  await ui.getByRole('switch', { name: 'Controle virtual (mouse e teclado)' }).click();
  await ui.keyboard.press('Escape');
  await expect(tab(ui, /^Jogo glove aviso pads:0$/)).toBeVisible();

  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/jogar', 'nuvem.test'));
  await expect(tab(privateUi, /^Jogo nativo pads:0$/)).toBeVisible();
  await privateUi.locator('.protection-button').click();
  await expect(privateUi.getByRole('switch', { name: /Controle virtual/ })).toHaveCount(0);
});

test('CA-08: trocar a tecla nas configurações; Esc cancela sem fechar a página', async ({
  glove: { ui },
}) => {
  await ui
    .getByRole('button', { name: /Configurações/ })
    .first()
    .click();
  const change = ui.getByRole('button', { name: 'Trocar a tecla de A', exact: true });
  await change.click();
  await ui.keyboard.press('Escape');
  await expect(
    ui.getByRole('heading', { name: 'Controle virtual (mouse e teclado)' }),
  ).toBeVisible();
  const row = ui
    .getByLabel('Teclas do controle virtual')
    .locator('.shortcut-row', { has: ui.locator('dt', { hasText: /^A$/ }) });
  await expect(row.locator('kbd')).toHaveText('Espaço');

  await change.click();
  await ui.keyboard.press('KeyJ');
  await expect(row.locator('kbd')).toHaveText('J');
  await expect(ui.getByText('Controle virtual salvo.')).toBeVisible();
});
