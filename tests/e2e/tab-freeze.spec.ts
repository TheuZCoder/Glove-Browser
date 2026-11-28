import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-095. Com a opção de teste, a aba de fundo é congelada depois de 300 ms e suspensa depois
// de 8 s. Sob o Playwright o Chromium não para as abas de fundo, congeladas ou não; o efeito
// (CPU) é medido em tests/benchmark/background-freeze.spec.ts. Aqui: congelar não quebra nada.
const COUNTER_PAGE = `<title>Contador</title><body>contador<script>
  window.ticks = 0;
  setInterval(() => { window.ticks += 1; }, 100);
</script></body>`;

test.use({
  launchArgs: ['--glove-test-freeze-after-ms=300', '--glove-test-suspend-after-ms=8000'],
  pages: { '/contador': COUNTER_PAGE, '/outra': '<title>Outra</title><body>outra</body>' },
});

const tab = (ui: Page, name: string) => ui.getByRole('tab', { name: new RegExp(name) });

/** Os tiques do relógio da página do contador; a leitura trava se a página ficou congelada. */
function ticks(app: ElectronApplication): Promise<number> {
  return app.evaluate(async ({ webContents }) => {
    const page = webContents
      .getAllWebContents()
      .find((contents) => contents.getURL().endsWith('/contador'));
    return page ? ((await page.executeJavaScript('window.ticks')) as number) : 0;
  });
}

async function openInNewTab(ui: Page, url: string): Promise<void> {
  await ui.getByRole('button', { name: 'Nova guia' }).click();
  await expect(ui.getByRole('tab', { name: /Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, url);
}

test('CA-01/CA-02: a aba de fundo congelada volta a rodar ao ser aberta', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/contador'));
  await expect(tab(ui, 'Contador')).toBeVisible();
  await openInNewTab(ui, server.url('/outra'));
  await expect(tab(ui, 'Outra')).toBeVisible();
  // Dá tempo de o prazo vencer, mas não o da suspensão.
  await ui.waitForTimeout(3_500);

  await tab(ui, 'Contador').click();
  // Aberta, a página responde e o relógio anda de novo.
  const before = await ticks(app);
  await expect.poll(() => ticks(app)).toBeGreaterThan(before + 3);
  await expect(tab(ui, 'Contador')).toHaveAttribute('data-suspended', 'false');
});

test('CA-03: a aba congelada ainda é suspensa no prazo dela', async ({ glove: { ui }, server }) => {
  await navigate(ui, server.url('/contador'));
  await expect(tab(ui, 'Contador')).toBeVisible();
  await openInNewTab(ui, server.url('/outra'));
  await expect(tab(ui, 'Contador')).toHaveAttribute('data-suspended', 'true', { timeout: 15_000 });
});
