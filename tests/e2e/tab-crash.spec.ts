import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-044. O processo da página é derrubado de propósito, pelo processo principal.

test.use({
  launchArgs: ['--no-proxy-server'],
  pages: { '/': '<title>Inicio</title><body>Pagina viva</body>' },
});

test('CA-01/CA-02: a aba que caiu mostra o erro e "Tentar novamente" a traz de volta', async ({
  glove: { app, ui },
  server,
}) => {
  const url = server.url('/', 'site.test');
  await navigate(ui, url);
  await expect(ui.getByRole('tab', { name: /Inicio/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await app.evaluate(({ webContents }, address) => {
    webContents
      .getAllWebContents()
      .find((contents) => contents.getURL() === address)
      ?.forcefullyCrashRenderer();
  }, url);

  await expect(ui.getByRole('heading', { name: 'Esta página parou de funcionar' })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(0);

  await ui.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(ui.getByRole('heading', { name: 'Esta página parou de funcionar' })).toBeHidden();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  const alive = await app.evaluate(({ webContents }, address) => {
    const contents = webContents.getAllWebContents().find((item) => item.getURL() === address);
    return contents ? !contents.isCrashed() : false;
  }, url);
  expect(alive).toBe(true);
});
