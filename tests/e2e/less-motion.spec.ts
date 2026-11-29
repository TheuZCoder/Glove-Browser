import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, launchGlove, navigate, test } from './glove-app';

// FEAT-107: a página de teste diz no título se o navegador pede menos movimento.
test.use({
  pages: {
    '/movimento': `<title>movimento</title><script>
      document.title = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'parado' : 'mexendo';
    </script>`,
  },
});

const lessMotion = (ui: Page) =>
  ui.getByRole('region', { name: 'Aparência' }).getByRole('switch', { name: /^Menos animações/ });

test('CA-01/CA-02: menos animações vale depois de reiniciar e os sites param de mexer', async ({
  server,
}) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-less-motion-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    await navigate(ui, server.url('/movimento'));
    await expect(ui.getByRole('tab', { name: 'mexendo' })).toBeVisible();

    await ui.getByRole('button', { name: 'Configurações' }).click();
    await lessMotion(ui).click();
    await expect(ui.getByTestId('less-motion-restart-notice')).toBeVisible();
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir));
    await navigate(ui, server.url('/movimento'));
    await expect(ui.getByRole('tab', { name: 'parado' })).toBeVisible();
    await ui.getByRole('button', { name: 'Configurações' }).click();
    await expect(lessMotion(ui)).toBeChecked();
    await expect(ui.getByTestId('less-motion-restart-notice')).toHaveCount(0);
    await app.close();
  } finally {
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
