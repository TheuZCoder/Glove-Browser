import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-159: o jogo da frente passa do limite de CPU o tempo todo e não deve ser freado.
const BUSY_GAME = `<title>Jogo pesado</title><canvas id="game" width="300" height="200"></canvas><script>
  const work = () => { const end = Date.now() + 90; while (Date.now() < end) {} setTimeout(work, 5); };
  work();
</script>`;

test.use({
  launchArgs: ['--glove-test-cpu-sample-ms=400'],
  pages: { '/jogo': BUSY_GAME },
});

test('o jogo da frente com o mouse preso não é freado', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/jogo', 'jogo.test'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await focusWindow(app);
  await lockPointer(app);

  // Três medições de 400 ms freariam uma página comum; aqui passam várias.
  await ui.waitForTimeout(4_000);
  await expect(ui.getByRole('button', { name: /usou CPU demais/ })).toBeHidden();
});

async function focusWindow(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.focus();
  });
}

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
