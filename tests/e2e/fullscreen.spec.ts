import type { ElectronApplication } from '@playwright/test';
import { CHROME_HEIGHT } from '../../src/contracts/layout';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// BUG-006: o vídeo em tela cheia cobre a janela inteira, sem a barra do navegador em cima.

test.use({
  pages: {
    '/': '<title>Video</title><div id="video" style="background:#000;height:200px">video</div>',
  },
});

test('a página em tela cheia cobre a janela e volta para baixo da barra ao sair', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: /Video/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await expect.poll(() => pageTop(app)).toBe(CHROME_HEIGHT);

  await runInPage(app, 'document.getElementById("video").requestFullscreen()');
  await expect.poll(() => pageTop(app)).toBe(0);
  await expect.poll(() => pageFillsWindow(app)).toBe(true);
  // Sair só depois de a página terminar de entrar, como o usuário faria.
  await expect.poll(() => pageInFullscreen(app)).toBe(true);

  await runInPage(app, 'document.exitFullscreen()');
  await expect.poll(() => pageTop(app)).toBe(CHROME_HEIGHT);
});

test('trocar de aba sai da tela cheia', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await runInPage(app, 'document.getElementById("video").requestFullscreen()');
  await expect.poll(() => pageTop(app)).toBe(0);

  // Na vida real o atalho chega pela página; aqui o clique vai direto à interface.
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect.poll(() => visiblePageViews(app)).toBe(0);
  await expect.poll(() => windowFullScreen(app)).toBe(false);
  await ui.getByRole('tab', { name: /Video/ }).click();
  await expect.poll(() => pageTop(app)).toBe(CHROME_HEIGHT);
});

/** Roda o código na página da frente como se fosse um clique do usuário. */
async function runInPage(app: ElectronApplication, code: string): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }, source) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    // Sem esperar a promessa: ela só resolve quando a janela termina de entrar em tela cheia.
    await page?.webContents.executeJavaScript(`void ${source}`, true);
  }, code);
}

function pageInFullscreen(app: ElectronApplication): Promise<boolean> {
  return app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    return (
      (await page?.webContents.executeJavaScript('document.fullscreenElement !== null')) === true
    );
  });
}

function pageTop(app: ElectronApplication): Promise<number> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    return window?.contentView.children[0]?.getBounds().y ?? -1;
  });
}

function pageFillsWindow(app: ElectronApplication): Promise<boolean> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const bounds = window?.contentView.children[0]?.getBounds();
    const [width, height] = window?.getContentSize() ?? [];
    return bounds?.width === width && bounds?.height === height;
  });
}

function windowFullScreen(app: ElectronApplication): Promise<boolean> {
  return app.evaluate(
    ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isFullScreen() ?? false,
  );
}
