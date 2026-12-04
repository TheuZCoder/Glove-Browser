import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, launchGlove, navigate, test } from './glove-app';

// FEAT-108. Cada site guarda um cookie e um item no localStorage. Na segunda abertura, a faxina
// roda logo e conta os dias como se fossem 100 depois: só o site favoritado guarda os dele.
test.use({
  pages: {
    '/guarda': `<title>guardado</title><script>
      document.cookie = 'gato=' + location.hostname + '; max-age=99999999; path=/';
      localStorage.setItem('gato', '1');
    </script>`,
    '/pede': `<title>esperando</title><script>
      Notification.requestPermission().then((answer) => { document.title = 'resposta:' + answer; });
    </script>`,
    '/le': `<title>le</title><script>
      document.title = 'ls:' + (localStorage.getItem('gato') ?? 'vazio');
    </script>`,
  },
});

const LATER = ['--glove-test-forgotten-sites-ms=200', '--glove-test-days-ahead=100'];
function savedPermissions(userDataDir: string): unknown {
  const file = readFileSync(join(userDataDir, 'preferences.json'), 'utf8');
  return (JSON.parse(file) as { sitePermissions?: unknown }).sitePermissions;
}

const section = (ui: Page) => ui.getByRole('region', { name: 'Limpar ao sair' });

function cookieDomains(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(async ({ session }) => {
    const cookies = await session.fromPartition('persist:glove-browsing').cookies.get({});
    return cookies.map(({ domain }) => domain ?? '').sort();
  });
}

test('CA-01/CA-02/CA-05: o site esquecido perde cookies e dados; o favorito fica', async ({
  server,
}) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-forgotten-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    for (const host of ['favorito.test', 'esquecido.test']) {
      await navigate(ui, server.url('/guarda', host));
      await expect.poll(() => cookieDomains(app)).toContain(host);
    }
    await navigate(ui, server.url('/le', 'favorito.test'));
    await expect(ui.getByRole('tab', { name: /^ls:1/ })).toBeVisible();
    const star = ui.getByRole('button', { name: 'Favoritar esta página' });
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir, LATER));
    await expect.poll(() => cookieDomains(app)).toEqual(['favorito.test']);
    await navigate(ui, server.url('/le', 'esquecido.test'));
    await expect(ui.getByRole('tab', { name: /^ls:vazio/ })).toBeVisible();
    await navigate(ui, server.url('/le', 'favorito.test'));
    await expect(ui.getByRole('tab', { name: /^ls:1/ })).toBeVisible();

    await ui.getByRole('button', { name: 'Configurações' }).click();
    await expect(section(ui).getByTestId('forgotten-sites-report')).toHaveText(
      '1 site esquecido foi limpo este mês.',
    );
    await expect(section(ui).getByRole('radio', { name: 'Depois de 90 dias' })).toBeChecked();
    await app.close();
  } finally {
    // No Windows o Chromium solta o `lockfile` um instante depois de fechar.
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-04: com a faxina em "Nunca", nada sai', async ({ server }) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-forgotten-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    await navigate(ui, server.url('/guarda', 'esquecido.test'));
    await expect.poll(() => cookieDomains(app)).toContain('esquecido.test');
    await ui.getByRole('button', { name: 'Configurações' }).click();
    await section(ui).getByRole('radio', { name: 'Nunca' }).click();
    await expect(section(ui).getByRole('radio', { name: 'Nunca' })).toBeChecked();
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir, LATER));
    // A faxina já teve tempo de rodar: o cookie continua.
    await ui.getByRole('button', { name: 'Configurações' }).click();
    await expect(section(ui).getByTestId('forgotten-sites-report')).toBeVisible();
    expect(await cookieDomains(app)).toEqual(['esquecido.test']);
    await app.close();
  } finally {
    // No Windows o Chromium solta o `lockfile` um instante depois de fechar.
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('FEAT-115 CA-01/CA-02: o site esquecido, mesmo sem cookie, perde a permissão lembrada', async ({
  server,
}) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-forgotten-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    await navigate(ui, server.url('/pede', 'camera.test'));
    await ui.getByRole('button', { name: 'Sempre neste site' }).click();
    await expect(ui.getByRole('tab', { name: 'resposta:granted' })).toBeVisible();
    await expect
      .poll(() => savedPermissions(userDataDir))
      .toEqual({ 'camera.test': { notifications: 'allow' } });
    // A aba aberta nunca é faxinada: ela sai do site antes de fechar.
    await navigate(ui, server.url('/le', 'outro.test'));
    await expect(ui.getByRole('tab', { name: /^ls:/ })).toBeVisible();
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir, LATER));
    await expect.poll(() => savedPermissions(userDataDir)).toEqual({});
    await navigate(ui, server.url('/pede', 'camera.test'));
    await expect(ui.getByRole('alertdialog')).toBeVisible();
    await app.close();
  } finally {
    // No Windows o Chromium solta o `lockfile` um instante depois de fechar.
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
