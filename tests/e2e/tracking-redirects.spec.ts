import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-092: o link que passa pelo redirecionamento do Google vai direto ao destino. Nos testes,
// `www.google.com` não existe (só `*.test` e o servidor local respondem): se o Glove não pulasse
// o salto, a aba cairia na página de erro.

const LINK_SCRIPT = `
  const link = document.getElementById('link');
  link.href = 'http://www.google.com/url?q=' + encodeURIComponent(location.origin + '/destino?utm_source=busca') + '&usg=x';
`;

test.use({
  pages: {
    '/resultados': `<title>Resultados</title><a id="link">destino</a><script>${LINK_SCRIPT}</script>`,
    '/destino': '<title>Destino</title>chegou',
    '/destino?utm_source=busca': '<title>Com rastreio</title>não devia',
  },
});

test('o clique no link do Google vai direto ao destino, sem o rastreio', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/resultados'));
  await expect(ui.getByRole('tab', { name: /^Resultados/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    await page?.webContents.executeJavaScript('document.getElementById("link").click()');
  });
  await expect(ui.getByRole('tab', { name: /^Destino/ })).toBeVisible();
  await expect(ui.getByRole('combobox', { name: 'Barra de endereço' })).toHaveValue(/\/destino$/);
});
