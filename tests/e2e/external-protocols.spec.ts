import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-012. O link cobre a página toda; o script tenta abrir sozinho, sem clique.
test.use({
  pages: {
    '/contato': `<title>Contato</title><body style="margin:0">
      <a href="mailto:contato@example.com?subject=Oi" style="display:block;width:100vw;height:100vh">e-mail</a>
    </body>`,
    '/sozinho': `<title>Sozinho</title><body><script>location.href = 'tel:123';</script></body>`,
    '/perigoso': `<title>Perigoso</title><body style="margin:0">
      <a href="ms-msdt:/id PCWDiagnostic" style="display:block;width:100vw;height:100vh">x</a>
    </body>`,
  },
});

/** Troca o `shell.openExternal` do principal por um registro, para nada abrir de verdade. */
async function recordOpenExternal(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell }) => {
    const opened: string[] = [];
    (globalThis as unknown as { opened: string[] }).opened = opened;
    shell.openExternal = (url: string) => {
      opened.push(url);
      return Promise.resolve();
    };
  });
}

function openedUrls(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);
}

async function clickPage(app: ElectronApplication, path: string): Promise<void> {
  await app.evaluate(({ webContents }, suffix) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
    if (!page) throw new Error(`Página ${suffix} não encontrada.`);
    page.sendInputEvent({ type: 'mouseDown', x: 200, y: 200, button: 'left', clickCount: 1 });
    page.sendInputEvent({ type: 'mouseUp', x: 200, y: 200, button: 'left', clickCount: 1 });
  }, path);
}

test('CA-01/CA-02/CA-03: link mailto pede confirmação; cancelar não abre, abrir entrega', async ({
  glove: { app, ui },
  server,
}) => {
  await recordOpenExternal(app);
  await navigate(ui, server.url('/contato', 'news.alpha.test'));
  await expect(ui.getByRole('tab', { name: 'Contato' })).toBeVisible();

  await clickPage(app, '/contato');
  const dialog = ui.getByRole('alertdialog');
  await expect(dialog).toContainText('alpha.test quer abrir o seu aplicativo de e-mail');
  await expect(dialog).toContainText('mailto:contato@example.com?subject=Oi');
  await ui.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  expect(await openedUrls(app)).toEqual([]);

  await clickPage(app, '/contato');
  await expect(dialog).toBeVisible();
  await ui.getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(await openedUrls(app)).toEqual(['mailto:contato@example.com?subject=Oi']);
  // A página continua onde estava.
  await expect(ui.getByRole('tab', { name: 'Contato' })).toBeVisible();
});

test('CA-04/CA-05: sem clique ou com esquema fora da lista, nada é pedido', async ({
  glove: { app, ui },
  server,
}) => {
  await recordOpenExternal(app);
  await navigate(ui, server.url('/sozinho'));
  await expect(ui.getByRole('tab', { name: 'Sozinho' })).toBeVisible();

  await navigate(ui, server.url('/perigoso'));
  await expect(ui.getByRole('tab', { name: 'Perigoso' })).toBeVisible();
  await clickPage(app, '/perigoso');

  // Dá tempo de um diálogo aparecer, se fosse aparecer.
  await ui.waitForTimeout(500);
  await expect(ui.getByRole('alertdialog')).toHaveCount(0);
  expect(await openedUrls(app)).toEqual([]);
});
