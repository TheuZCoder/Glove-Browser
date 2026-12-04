import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, launchGlove, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-065. A página de teste diz o tema que vê e tem um quadrado branco sem tema escuro, para
// conferir o modo escuro forçado do Chromium.
const PAGES = {
  '/tema': `<title>tema</title><body style="margin:0;background:#fff">
    <div id="cor" style="width:200px;height:200px;background:#fff"></div>
    <script>
      const query = matchMedia('(prefers-color-scheme: dark)');
      const show = () => { document.title = query.matches ? 'escuro' : 'claro'; };
      query.addEventListener('change', show);
      show();
    </script></body>`,
};
test.use({ pages: PAGES });

const openSettings = (ui: Page) => ui.getByRole('button', { name: 'Configurações' }).click();
const section = (ui: Page) => ui.getByRole('region', { name: 'Aparência' });

/** A cor de fundo da moldura da janela, como o Chromium desenhou. */
const appBackground = (ui: Page) =>
  ui.locator('.app').evaluate((element) => getComputedStyle(element).backgroundColor);

const DARK = 'rgb(16, 20, 30)';
const LIGHT = 'rgb(239, 241, 246)';

/** Brilho (0 a 255) de um ponto do quadrado branco da página de teste. */
function pagePixel(app: ElectronApplication): Promise<number> {
  return app.evaluate(async ({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/tema'));
    if (!page) return -1;
    const image = await page.capturePage({ x: 50, y: 50, width: 1, height: 1 });
    const [blue = 0, green = 0, red = 0] = image.toBitmap();
    return Math.round((red + green + blue) / 3);
  });
}

test('CA-01/CA-02: a aparência muda a interface e os sites na hora, e fica gravada', async ({
  glove: { ui, userDataDir },
  server,
}) => {
  // CA-06: quem nunca escolheu continua com o Glove escuro.
  await expect.poll(() => appBackground(ui)).toBe(DARK);
  await navigate(ui, server.url('/tema'));
  await expect(ui.getByRole('tab', { name: 'escuro' })).toBeVisible();

  await openSettings(ui);
  await section(ui).getByRole('radio', { name: /Claro/ }).click();
  await expect(section(ui).getByRole('radio', { name: /Claro/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect.poll(() => appBackground(ui)).toBe(LIGHT);
  // O site aberto recebe a troca sem recarregar, quando volta a aparecer.
  await ui.keyboard.press('Escape');
  await expect(ui.getByRole('tab', { name: 'claro' })).toBeVisible();

  await openSettings(ui);
  await section(ui)
    .getByRole('radio', { name: /Escuro/ })
    .click();
  await expect.poll(() => appBackground(ui)).toBe(DARK);
  await ui.keyboard.press('Escape');
  await expect(ui.getByRole('tab', { name: 'escuro' })).toBeVisible();
  const saved = JSON.parse(readFileSync(join(userDataDir, 'preferences.json'), 'utf8')) as {
    appearance?: string;
  };
  expect(saved.appearance).toBe('dark');
});

test('CA-03: a janela privada fica escura mesmo com a aparência clara', async ({
  glove: { app, ui },
}) => {
  await openSettings(ui);
  await section(ui).getByRole('radio', { name: /Claro/ }).click();
  await expect.poll(() => appBackground(ui)).toBe(LIGHT);

  const privateUi = await openPrivateWindow(app, ui);
  await expect
    .poll(() =>
      privateUi.locator('.chrome').evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe('rgb(36, 28, 68)');
});

test('CA-04/CA-05: escurecer sites sem tema escuro vale depois de reiniciar', async ({
  server,
}) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-appearance-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    await navigate(ui, server.url('/tema'));
    await expect(ui.getByRole('tab', { name: 'escuro' })).toBeVisible();
    // Sem a opção, o branco da página continua branco.
    await expect.poll(() => pagePixel(app)).toBeGreaterThan(240);

    await openSettings(ui);
    await section(ui)
      .getByRole('switch', { name: /^Escurecer/ })
      .click();
    await expect(ui.getByTestId('force-dark-restart-notice')).toBeVisible();
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir));
    await navigate(ui, server.url('/tema'));
    await expect(ui.getByRole('tab', { name: 'escuro' })).toBeVisible();
    await expect.poll(() => pagePixel(app)).toBeLessThan(80);
    await openSettings(ui);
    await expect(section(ui).getByRole('switch', { name: /^Escurecer/ })).toBeChecked();
    await expect(ui.getByTestId('force-dark-restart-notice')).toHaveCount(0);
    await app.close();
  } finally {
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
