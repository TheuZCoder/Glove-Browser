import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-004. A página mostra no título o cookie que recebeu e depois grava um, então a segunda
// visita na mesma sessão mostra "visita=1".
const COOKIE_PAGE = `<script>
  document.title = 'cookie:' + (document.cookie || 'nenhum');
  document.cookie = 'visita=1; max-age=3600';
</script>`;
const AD = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

test.use({
  pages: {
    '/cookie': COOKIE_PAGE,
    '/anuncios': `<title>Anuncios</title><body><script src="${AD}"></script></body>`,
  },
});

/** Abre uma janela privada a partir de `ui` e devolve a UI dela. */
async function openPrivateWindow(app: ElectronApplication, ui: Page): Promise<Page> {
  const known = new Set(app.windows());
  await ui.getByRole('button', { name: 'Nova janela privada' }).click();
  let opened: Page | undefined;
  await expect
    .poll(async () => {
      for (const candidate of app.windows()) {
        if (known.has(candidate)) continue;
        if ((await candidate.getByTestId('private-badge').count()) > 0) opened = candidate;
      }
      return opened !== undefined;
    })
    .toBe(true);
  if (!opened) throw new Error('A janela privada não abriu.');
  return opened;
}

async function visitCookiePage(ui: Page, url: string, expected: string): Promise<void> {
  await navigate(ui, url);
  await expect(ui.getByRole('tab', { name: `cookie:${expected}` })).toBeVisible();
}

test('a janela privada não recebe nem guarda cookies', async ({ glove: { app, ui }, server }) => {
  const url = server.url('/cookie');
  await visitCookiePage(ui, url, 'nenhum');
  await visitCookiePage(ui, url, 'visita=1');

  // CA-01 e CA-03: janela identificada como privada e sem o cookie da janela normal.
  const first = await openPrivateWindow(app, ui);
  await expect(first).toHaveTitle('Glove Browser (janela privada)');
  await expect(ui.getByTestId('private-badge')).toBeHidden();
  await visitCookiePage(first, url, 'nenhum');
  await visitCookiePage(first, url, 'visita=1');

  // CA-02: fechar a janela privada apaga o cookie dela; a normal continua com o seu.
  await first.evaluate(() => {
    (globalThis as unknown as { close: () => void }).close();
  });
  const second = await openPrivateWindow(app, ui);
  await visitCookiePage(second, url, 'nenhum');
  await visitCookiePage(ui, url, 'visita=1');
});

test('CA-04: o bloqueador protege a janela privada', async ({ glove: { app, ui }, server }) => {
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/anuncios'));
  await expect(privateUi.getByTestId('blocked-badge')).toHaveText('1');
});
