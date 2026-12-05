import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-085: menu do botão direito e links abertos em segundo plano.

test.use({
  pages: {
    '/': '<title>Origem</title><a id="link" href="/destino" style="display:block;font-size:40px">destino</a>',
    '/destino': '<title>Destino</title>chegou',
  },
});

test('a página tem menu do botão direito', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  expect(await pageListeners(app, 'context-menu')).toBeGreaterThan(0);
});

test('clique do meio num link abre a aba em segundo plano, ao lado', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: /Origem/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  const contentsBefore = await allContents(app);

  await middleClickLink(app);

  // FEAT-102: a aba nova espera, com o nome do site, sem página na memória.
  const waiting = ui.getByRole('tab', { name: /127\.0\.0\.1/ });
  await expect(waiting).toBeVisible();
  await expect(ui.getByRole('tab', { name: /Origem/, selected: true })).toBeVisible();
  expect(await allContents(app)).toBe(contentsBefore);

  await waiting.click();
  await expect(ui.getByRole('tab', { name: /Destino/, selected: true })).toBeVisible();
  expect(await allContents(app)).toBe(contentsBefore + 1);
});

function allContents(app: ElectronApplication): Promise<number> {
  return app.evaluate(({ webContents }) => webContents.getAllWebContents().length);
}

function pageListeners(app: ElectronApplication, event: string): Promise<number> {
  return app.evaluate(({ BrowserWindow }, name) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    return page?.webContents.listenerCount(name) ?? 0;
  }, event);
}

async function middleClickLink(app: ElectronApplication): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    const contents = page?.webContents;
    if (!contents) return;
    const { x, y } = (await contents.executeJavaScript(
      '(() => { const r = document.getElementById("link").getBoundingClientRect(); return { x: Math.round(r.left + 10), y: Math.round(r.top + 10) }; })()',
    )) as { x: number; y: number };
    contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'middle', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'middle', clickCount: 1 });
  });
}
