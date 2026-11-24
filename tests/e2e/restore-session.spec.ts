import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, launchGlove, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-024.
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
    '/segredo': '<title>Segredo</title><body>segredo</body>',
  },
});

const restoreSwitch = (ui: Page) =>
  ui
    .getByRole('main', { name: 'Configurações' })
    .getByRole('switch', { name: 'Reabrir as abas da última vez' });

function tabsOf(ui: Page): Promise<{ title: string; suspended: boolean; active: boolean }[]> {
  return ui.evaluate(async () => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const result = await glove.browser.getState();
    if (!result.ok) return [];
    return result.value.tabs.map((tab) => ({
      title: tab.title,
      suspended: tab.isSuspended,
      active: tab.id === result.value.activeTabId,
    }));
  });
}

test('CA-01: desligado por padrão, abre só a nova guia', async ({
  glove: { app, ui, userDataDir },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Um/ })).toBeVisible();
  await app.close();
  expect(existsSync(join(userDataDir, 'session.json'))).toBe(false);

  const again = await launchGlove(userDataDir);
  try {
    await expect
      .poll(() => tabsOf(again.ui))
      .toEqual([{ title: '', suspended: false, active: true }]);
  } finally {
    await again.app.close();
  }
});

test('CA-02..CA-05: ligado, reabre as abas normais; a de trás só carrega ao abrir', async ({
  glove: { app, ui, userDataDir },
  server,
}) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await restoreSwitch(ui).click();
  await expect(restoreSwitch(ui)).toHaveAttribute('aria-checked', 'true');
  await ui.keyboard.press('Escape');

  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Um/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(ui.getByRole('tab', { name: /^Dois/ })).toBeVisible();

  // CA-04: a janela privada nunca entra.
  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/segredo'));
  await expect(privateUi.getByRole('tab', { name: /^Segredo/ })).toBeVisible();
  await app.close();

  const again = await launchGlove(userDataDir);
  try {
    await expect
      .poll(() => tabsOf(again.ui))
      .toEqual([
        { title: 'Um', suspended: true, active: false },
        { title: 'Dois', suspended: false, active: true },
      ]);
    await again.ui.getByRole('tab', { name: /^Um/ }).click();
    await expect.poll(async () => (await tabsOf(again.ui))[0]?.suspended).toBe(false);

    // CA-05: desligar apaga o arquivo na hora.
    await again.ui.getByRole('button', { name: 'Configurações' }).click();
    await restoreSwitch(again.ui).click();
    await expect(restoreSwitch(again.ui)).toHaveAttribute('aria-checked', 'false');
    await expect.poll(() => existsSync(join(userDataDir, 'session.json'))).toBe(false);
  } finally {
    await again.app.close();
  }
});
