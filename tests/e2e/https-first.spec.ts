import { expect, navigate, test } from './glove-app';

// FEAT-011. `antigo.e2e-glove.net` parece um site público, então o Glove tenta HTTPS primeiro.
// Ele aponta para o servidor de teste, que só fala HTTP: o HTTPS falha como num site antigo.
const LEGACY_HOST = 'antigo.e2e-glove.net';

test.use({
  launchArgs: [
    // Repete as regras do fixture com o site "público" a mais; vale a última opção passada.
    `--host-resolver-rules=MAP *.test 127.0.0.1, MAP ${LEGACY_HOST} 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`,
    // Na nuvem, o HTTPS passaria por um proxy; aqui ele precisa falhar direto no servidor.
    '--no-proxy-server',
  ],
  pages: {
    '/': '<title>Antigo</title><body>site antigo</body>',
    '/outra': '<title>Outra</title><body>outra</body>',
    '/links': `<title>Links</title><body style="margin:0">
      <a id="link" style="display:block;width:100vw;height:100vh">ir</a>
      <script>document.getElementById('link').href = 'http://${LEGACY_HOST}:' + location.port + '/';</script>
    </body>`,
  },
});

test('CA-01/CA-02/CA-03: HTTP vira HTTPS; sem HTTPS, avisa e só abre em HTTP se o usuário confirmar', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/', LEGACY_HOST));
  const warning = ui.getByRole('heading', { name: 'Este site não oferece conexão segura' });
  await expect(warning).toBeVisible();
  await expect(ui.getByText(server.url('/', LEGACY_HOST))).toBeVisible();

  await ui.getByRole('button', { name: 'Continuar em HTTP (não seguro)' }).click();
  await expect(ui.getByRole('tab', { name: 'Antigo' })).toBeVisible();
  await expect(ui.getByLabel('Barra de endereço')).toHaveValue(server.url('/', LEGACY_HOST));

  // CA-04: o site confirmado abre em HTTP sem perguntar de novo.
  await navigate(ui, server.url('/outra', LEGACY_HOST));
  await expect(ui.getByRole('tab', { name: 'Outra' })).toBeVisible();
  await expect(warning).toBeHidden();
});

test('CA-05: link da página para HTTP também passa pelo HTTPS primeiro', async ({
  glove: { app, ui },
  server,
}) => {
  // Site local (`.test`): fica em HTTP sem aviso.
  await navigate(ui, server.url('/links', 'news.alpha.test'));
  await expect(ui.getByRole('tab', { name: 'Links' })).toBeVisible();

  await app.evaluate(({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/links'));
    if (!page) throw new Error('Página de links não encontrada.');
    page.sendInputEvent({ type: 'mouseDown', x: 200, y: 200, button: 'left', clickCount: 1 });
    page.sendInputEvent({ type: 'mouseUp', x: 200, y: 200, button: 'left', clickCount: 1 });
  });
  await expect(
    ui.getByRole('heading', { name: 'Este site não oferece conexão segura' }),
  ).toBeVisible();
});
