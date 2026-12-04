import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, launchGlove, test } from './glove-app';

// FEAT-107. O Playwright emula `prefers-reduced-motion` em toda página que ele vê, então o
// teste confere a opção do Chromium que o Glove passa ao abrir; que ela muda o `matchMedia` das
// páginas foi conferido à parte, num Electron sem Playwright.
const motionSwitch = (app: ElectronApplication) =>
  app.evaluate(({ app: electronApp }) =>
    electronApp.commandLine.hasSwitch('force-prefers-reduced-motion'),
  );

const lessMotion = (ui: Page) =>
  ui.getByRole('region', { name: 'Aparência' }).getByRole('switch', { name: /^Menos animações/ });

test('CA-01/CA-02: menos animações vale depois de reiniciar', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-less-motion-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    expect(await motionSwitch(app)).toBe(false);

    await ui.getByRole('button', { name: 'Configurações' }).click();
    await lessMotion(ui).click();
    await expect(ui.getByTestId('less-motion-restart-notice')).toBeVisible();
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir));
    expect(await motionSwitch(app)).toBe(true);
    await ui.getByRole('button', { name: 'Configurações' }).click();
    await expect(lessMotion(ui)).toBeChecked();
    await expect(ui.getByTestId('less-motion-restart-notice')).toHaveCount(0);
    await app.close();
  } finally {
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
