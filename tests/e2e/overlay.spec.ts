import type { ElectronApplication } from '@playwright/test';
import { SIDE_PANEL_WIDTH } from '../../src/contracts/layout';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// BUG-001: painéis, avisos e erros precisam aparecer mesmo com uma página aberta.

test('o painel de proteção fica ao lado da página, que continua na janela (FEAT-075)', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: /Inicio/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await countPageFrames(app);
  const fullWidth = await pageViewWidth(app);

  await ui.getByTitle('Painel de privacidade').click();
  await expect(ui.getByText('Proteção Glove')).toBeVisible();
  await expect.poll(() => pageViewWidth(app)).toBe(fullWidth - SIDE_PANEL_WIDTH);
  expect(await visiblePageViews(app)).toBe(1);
  await expect(ui.locator('img.page-snapshot')).toHaveCount(0);
  // A página segue desenhando quadros (um vídeo seguiria tocando), em vez de virar foto.
  const before = await pageFrames(app);
  await expect.poll(() => pageFrames(app)).toBeGreaterThan(before + 5);

  await ui.keyboard.press('Escape');
  await expect(ui.getByText('Proteção Glove')).toBeHidden();
  await expect.poll(() => pageViewWidth(app)).toBe(fullWidth);
});

test('o que cobre a página tira ela da frente e mostra a foto dela (BUG-001)', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(ui.getByRole('main', { name: 'Histórico' })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(0);

  await ui.keyboard.press('Escape');
  await expect.poll(() => visiblePageViews(app)).toBe(1);
});

test('erro de carregamento mostra a página de erro do Glove no lugar da página', async ({
  glove: { app, ui },
}) => {
  // Porta 1 em loopback: conexão recusada na hora, sem depender de rede externa.
  await navigate(ui, 'http://127.0.0.1:1/');
  await expect(ui.getByRole('alert')).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(0);
});

/** Largura da página na janela; −1 sem página. */
function pageViewWidth(app: ElectronApplication): Promise<number> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    return window?.contentView.children[0]?.getBounds().width ?? -1;
  });
}

/** Conta os quadros que a página desenha, como um vídeo tocando faria. */
async function countPageFrames(app: ElectronApplication): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    await page?.webContents.executeJavaScript(
      'window.__frames = 0; const tick = () => { window.__frames++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);',
    );
  });
}

function pageFrames(app: ElectronApplication): Promise<number> {
  return app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    return (
      ((await page?.webContents.executeJavaScript('window.__frames')) as number | undefined) ?? -1
    );
  });
}
