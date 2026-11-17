import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-009. `/sem-gesto` tenta abrir um pop-up sozinha, ao carregar. `/login` simula o login
// OAuth: um clique abre `/oauth` com `window.open`, que devolve o "token" pelo `window.opener`
// e se fecha.
const NO_GESTURE_PAGE = `<title>Sem gesto</title><body><script>
  const popup = window.open('/alvo');
  document.title = popup ? 'abriu' : 'bloqueado';
</script></body>`;
const LOGIN_PAGE = `<title>Login</title><body style="margin:0">
  <button id="entrar" style="width:100vw;height:100vh">Entrar</button>
  <script>
    addEventListener('message', (event) => { document.title = 'login:' + event.data; });
    document.getElementById('entrar').addEventListener('click', () => {
      window.open('/oauth', 'oauth', 'width=500,height=600');
    });
  </script></body>`;
const OAUTH_PAGE = `<title>Autorizar</title><body><script>
  setTimeout(() => {
    window.opener.postMessage('token-123', '*');
    window.close();
  }, 300);
</script></body>`;

test.use({
  pages: {
    '/sem-gesto': NO_GESTURE_PAGE,
    '/alvo': '<title>Alvo</title><body>alvo</body>',
    '/login': LOGIN_PAGE,
    '/oauth': OAUTH_PAGE,
    '/link': `<title>Link</title><body style="margin:0">
      <a href="/alvo" target="_blank" style="display:block;width:100vw;height:100vh">abrir</a>
    </body>`,
  },
});

const tabs = (ui: Page) => ui.getByRole('tab');

/** Clica de verdade no meio da página cujo endereço termina em `path`. */
async function clickInPage(app: ElectronApplication, path: string): Promise<void> {
  await app.evaluate(({ webContents }, suffix) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
    if (!page) throw new Error(`Página ${suffix} não encontrada.`);
    // As páginas de teste cobrem a tela toda com o alvo do clique.
    page.sendInputEvent({ type: 'mouseDown', x: 200, y: 200, button: 'left', clickCount: 1 });
    page.sendInputEvent({ type: 'mouseUp', x: 200, y: 200, button: 'left', clickCount: 1 });
  }, path);
}

test('CA-01/CA-03: pop-up sem gesto é bloqueado, sinalizado e pode ser aberto depois', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/sem-gesto'));
  await expect(ui.getByRole('tab', { name: 'bloqueado' })).toBeVisible();
  await expect(tabs(ui)).toHaveCount(1);

  const indicator = ui.getByRole('button', { name: '1 pop-up bloqueado nesta página' });
  await expect(indicator).toBeVisible();
  await indicator.click();
  const target = server.url('/alvo');
  await ui.getByRole('button', { name: `Abrir pop-up ${target}` }).click();

  await expect(tabs(ui)).toHaveCount(2);
  await expect(ui.getByRole('tab', { name: 'Alvo', selected: true })).toBeVisible();
  await expect(ui.getByLabel('Barra de endereço')).toHaveValue(target);

  // De volta à aba de origem, o pop-up aberto saiu da lista e o aviso sumiu.
  await ui.getByRole('tab', { name: 'bloqueado' }).click();
  await expect(indicator).toBeHidden();
});

test('CA-04: o aviso some quando a aba vai para outra página', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/sem-gesto'));
  const indicator = ui.getByRole('button', { name: '1 pop-up bloqueado nesta página' });
  await expect(indicator).toBeVisible();
  await navigate(ui, server.url('/alvo'));
  await expect(ui.getByRole('tab', { name: 'Alvo' })).toBeVisible();
  await expect(indicator).toBeHidden();
});

test('CA-02/CA-05: com clique, o pop-up abre numa aba e o login pelo opener funciona', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/login'));
  await expect(ui.getByRole('tab', { name: 'Login' })).toBeVisible();
  await clickInPage(app, '/login');

  // O pop-up vira aba ativa, devolve o token à página de origem e se fecha.
  await expect(ui.getByRole('tab', { name: 'login:token-123', selected: true })).toBeVisible();
  await expect(tabs(ui)).toHaveCount(1);
  await expect(ui.getByRole('button', { name: /pop-ups? bloqueados?/ })).toHaveCount(0);
});

test('CA-02/CA-06: link com target=_blank abre numa aba com o isolamento de toda aba', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/link'));
  await expect(ui.getByRole('tab', { name: 'Link' })).toBeVisible();
  await clickInPage(app, '/link');

  await expect(ui.getByRole('tab', { name: 'Alvo', selected: true })).toBeVisible();
  await expect(tabs(ui)).toHaveCount(2);
  // A página do pop-up não enxerga nada do Node, como qualquer aba (RNF-SEG-01).
  const nodeGlobals: unknown = await app.evaluate(({ webContents }) =>
    webContents
      .getAllWebContents()
      .find((c) => c.getURL().endsWith('/alvo'))
      ?.executeJavaScript('[typeof process, typeof require, typeof module].join()'),
  );
  expect(nodeGlobals).toBe('undefined,undefined,undefined');
});
