import type { Page } from '@playwright/test';
import { violations } from './axe-audit';
import { useAppearance } from './emulate-appearance';
import { expect, test } from './glove-app';

// FEAT-146: lista dos atalhos de teclado nas configurações, achada pela busca.

const settings = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });
const shortcutsRegion = (ui: Page) => ui.getByRole('region', { name: 'Atalhos do teclado' });
const openSettings = async (ui: Page) => {
  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  await expect(settings(ui)).toBeVisible();
};
/** As teclas da linha cujo termo (`dt`) é `label`. */
const keysOf = (ui: Page, label: string) =>
  shortcutsRegion(ui)
    .locator('.shortcut-row')
    .filter({ has: ui.locator('dt', { hasText: new RegExp(`^${label}$`) }) })
    .locator('kbd');

test('CA-01: a lista está em Geral, com os grupos e as teclas', async ({ glove: { ui } }) => {
  await openSettings(ui);
  await settings(ui)
    .getByRole('navigation', { name: 'Seções das configurações' })
    .getByRole('button', { name: 'Atalhos do teclado' })
    .click();
  await expect(shortcutsRegion(ui).getByRole('heading', { level: 3 })).toBeFocused();
  await expect(shortcutsRegion(ui).getByRole('heading', { level: 4 })).toHaveText([
    'Abas',
    'Navegação',
    'Página',
    'Janelas e painéis',
  ]);
  await expect(keysOf(ui, 'Reabrir a aba ou a janela que você fechou')).toHaveText([
    'Ctrl+Shift+T',
  ]);
  await expect(keysOf(ui, 'Nova janela')).toHaveText(['Ctrl+N']);
  await expect(keysOf(ui, 'Ir para a próxima aba')).toHaveText(['Ctrl+Tab', 'Ctrl+PgDn']);
  await expect(keysOf(ui, 'Ir para a aba 1 a 8')).toHaveText(['Ctrl+1', 'Ctrl+8']);
  await expect(keysOf(ui, 'Gerenciador de tarefas')).toHaveText(['Shift+Esc']);
});

test('CA-04: buscar por uma ação mostra a lista com a tecla dela', async ({ glove: { ui } }) => {
  await openSettings(ui);
  await settings(ui).getByRole('searchbox', { name: 'Buscar nas configurações' }).fill('modo mini');
  await expect(shortcutsRegion(ui)).toBeVisible();
  await expect(keysOf(ui, 'Modo mini do vídeo')).toHaveText(['Ctrl+Shift+M']);
});

test('CA-05: a tecla da lista funciona', async ({ glove: { app, ui } }) => {
  await openSettings(ui);
  const key = await keysOf(ui, 'Histórico').textContent();
  expect(key).toBe('Ctrl+H');
  await ui.keyboard.press('Escape');
  await expect(settings(ui)).toBeHidden();
  // A tecla vai por `sendInputEvent`: o principal lê os atalhos em `before-input-event`, que não
  // vê as teclas simuladas pelo Playwright.
  await app.evaluate(({ webContents }) => {
    const chrome = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/index.html'));
    if (!chrome) throw new Error('UI não encontrada.');
    chrome.focus();
    chrome.sendInputEvent({ type: 'keyDown', keyCode: 'H', modifiers: ['control'] });
    chrome.sendInputEvent({ type: 'keyUp', keyCode: 'H', modifiers: ['control'] });
  });
  await expect(ui.getByRole('main', { name: 'Histórico' })).toBeVisible();
});

for (const appearance of ['light', 'dark'] as const) {
  test(`CA-06: lista sem violações de acessibilidade no tema ${appearance}`, async ({
    glove: { ui },
  }) => {
    await useAppearance(ui, appearance);
    await openSettings(ui);
    await settings(ui).getByRole('searchbox', { name: 'Buscar nas configurações' }).fill('teclado');
    await expect(shortcutsRegion(ui)).toBeVisible();
    expect(await violations(ui)).toEqual([]);
  });
}
