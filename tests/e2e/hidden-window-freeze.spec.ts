import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-103: a janela escondida (minimizada, oculta ou com a tela bloqueada) congela as abas, e
// a ativa volta a rodar quando ela aparece. Sob o Playwright o Chromium não para a página
// congelada; o efeito na CPU fica na homologação. Aqui: esconder e mostrar não quebra a página.
test.use({
  pages: {
    '/contador': `<title>Contador</title><body><script>
      window.ticks = 0;
      setInterval(() => { window.ticks += 1; }, 100);
    </script></body>`,
  },
});

function ticks(app: ElectronApplication): Promise<number> {
  return app.evaluate(async ({ webContents }) => {
    const page = webContents
      .getAllWebContents()
      .find((contents) => contents.getURL().endsWith('/contador'));
    return page ? ((await page.executeJavaScript('window.ticks')) as number) : 0;
  });
}

function setWindowShown(app: ElectronApplication, shown: boolean): Promise<void> {
  return app.evaluate(({ BrowserWindow }, show) => {
    const [window] = BrowserWindow.getAllWindows();
    if (show) window?.show();
    else window?.hide();
  }, shown);
}

test('CA-01: esconder a janela e mostrar de novo devolve a aba ativa rodando', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/contador'));
  await expect(ui.getByRole('tab', { name: /Contador/ })).toBeVisible();

  await setWindowShown(app, false);
  await ui.waitForTimeout(500);
  await setWindowShown(app, true);

  const before = await ticks(app);
  await expect.poll(() => ticks(app)).toBeGreaterThan(before + 3);
});
