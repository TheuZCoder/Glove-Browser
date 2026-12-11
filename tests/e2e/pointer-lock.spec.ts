import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-149: jogos no navegador e na nuvem prendem o mouse; Esc e trocar de aba soltam.

test.use({
  pages: {
    '/': '<title>Jogo</title><canvas id="game" width="300" height="200"></canvas>',
  },
});

test('o jogo prende o mouse e o Esc solta', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await lockPointer(app);
  await expect.poll(() => pointerLocked(app)).toBe(true);

  await pressEscapeInPage(app);
  await expect.poll(() => pointerLocked(app)).toBe(false);
});

test('trocar de aba solta o mouse', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await lockPointer(app);
  await expect.poll(() => pointerLocked(app)).toBe(true);

  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect.poll(() => visiblePageViews(app)).toBe(0);
  await ui.getByRole('tab', { name: /Jogo/ }).click();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  expect(await pointerLocked(app)).toBe(false);
});

test('o jogo na nuvem pode prender as teclas', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  const result = await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    return (await page?.webContents.executeJavaScript(
      'navigator.keyboard.lock(["KeyW", "Escape"]).then(() => "ok", (error) => error.name)',
      true,
    )) as string;
  });
  expect(result).toBe('ok');
});

/** Pede o mouse preso como depois de um clique do usuário no jogo. */
async function lockPointer(app: ElectronApplication): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    page?.webContents.focus();
    await page?.webContents.executeJavaScript(
      'void document.getElementById("game").requestPointerLock()',
      true,
    );
  });
}

async function pressEscapeInPage(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    page?.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    page?.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  });
}

/** Procura a aba do jogo entre as views da janela, esteja ela na frente ou não. */
function pointerLocked(app: ElectronApplication): Promise<boolean> {
  return app.evaluate(async ({ webContents }) => {
    for (const contents of webContents.getAllWebContents()) {
      if (!contents.getURL().startsWith('http')) continue;
      const locked: unknown = await contents.executeJavaScript(
        'document.pointerLockElement !== null',
      );
      if (locked === true) return true;
    }
    return false;
  });
}
