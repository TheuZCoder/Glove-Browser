import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';
import { clickInPage } from './page-input';

// FEAT-066. Uma página que tenta sair da aba: tudo roda no mundo da página, como o script de um
// site malicioso rodaria. O que a página não alcança aqui, nenhum site alcança.
test.use({
  pages: {
    '/hostil': `<title>Hostil</title><body style="margin:0">
      <a href="/alvo" target="_blank" style="display:block;width:100vw;height:100vh">abrir</a>
    </body>`,
    '/alvo': '<title>Alvo</title><body>alvo</body>',
  },
});

/** Roda `code` no mundo da página cujo endereço termina em `suffix` e devolve o resultado. */
function inPage(app: ElectronApplication, suffix: string, code: string): Promise<unknown> {
  return app.evaluate(
    ({ webContents }, { path, script }) => {
      const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(path));
      if (!page) throw new Error(`Página ${path} não encontrada.`);
      return page.executeJavaScript(script) as Promise<unknown>;
    },
    { path: suffix, script: code },
  );
}

type RuntimePreferences = {
  url: string;
  ui: boolean;
  sandbox: unknown;
  contextIsolation: unknown;
  nodeIntegration: unknown;
  nodeIntegrationInSubFrames: unknown;
  webSecurity: unknown;
  allowRunningInsecureContent: unknown;
  webviewTag: unknown;
  experimentalFeatures: unknown;
};

/** As `webPreferences` com que cada `WebContents` vivo foi criado de fato. */
function runtimePreferences(app: ElectronApplication): Promise<RuntimePreferences[]> {
  return app.evaluate(({ webContents }) =>
    webContents.getAllWebContents().map((contents) => {
      // Existe no Electron 45, mas falta nos tipos dele: as opções com que o WebContents nasceu.
      const withPreferences = contents as unknown as {
        getLastWebPreferences(): Record<string, unknown> | null;
      };
      const preferences = withPreferences.getLastWebPreferences() ?? {};
      return {
        url: contents.getURL(),
        ui: contents.getURL().startsWith('glove://ui/'),
        sandbox: preferences.sandbox,
        contextIsolation: preferences.contextIsolation,
        nodeIntegration: preferences.nodeIntegration,
        nodeIntegrationInSubFrames: preferences.nodeIntegrationInSubFrames,
        webSecurity: preferences.webSecurity,
        allowRunningInsecureContent: preferences.allowRunningInsecureContent,
        webviewTag: preferences.webviewTag,
        experimentalFeatures: preferences.experimentalFeatures,
      };
    }),
  );
}

test('CA-01: toda janela, aba e pop-up vivo roda com sandbox e isolamento', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/hostil', 'evil.test'));
  await expect(ui.getByRole('tab', { name: 'Hostil' })).toBeVisible();
  await clickInPage(app, '/hostil');
  await expect(ui.getByRole('tab', { name: 'Alvo', selected: true })).toBeVisible();
  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/alvo', 'beta.test'));
  await expect(privateUi.getByRole('tab', { name: 'Alvo' })).toBeVisible();

  const all = await runtimePreferences(app);
  // Duas UIs, a aba hostil, o pop-up e a aba privada, no mínimo.
  expect(all.filter(({ ui: isUi }) => isUi)).toHaveLength(2);
  expect(all.filter(({ ui: isUi }) => !isUi).length).toBeGreaterThanOrEqual(3);
  for (const preferences of all) {
    expect(preferences, preferences.url).toMatchObject({
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
    });
    expect(preferences.nodeIntegrationInSubFrames, preferences.url).toBeFalsy();
    expect(preferences.webSecurity, preferences.url).not.toBe(false);
    expect(preferences.allowRunningInsecureContent, preferences.url).toBeFalsy();
    expect(preferences.experimentalFeatures, preferences.url).toBeFalsy();
  }
});

test('CA-02: o script da página não enxerga Node, Electron nem a API da UI', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/hostil', 'evil.test'));
  await expect(ui.getByRole('tab', { name: 'Hostil' })).toBeVisible();

  const globals = await inPage(
    app,
    '/hostil',
    `['require', 'process', 'module', 'Buffer', 'global', 'glove', 'ipcRenderer', 'electron']
      .filter((name) => typeof window[name] !== 'undefined')`,
  );
  expect(globals).toEqual([]);
});

test('CA-03: a página não lê a UI nem arquivos, e não navega para fora da web', async ({
  glove: { app, ui },
  server,
}) => {
  const address = server.url('/hostil', 'evil.test');
  await navigate(ui, address);
  await expect(ui.getByRole('tab', { name: 'Hostil' })).toBeVisible();

  const reads = await inPage(
    app,
    '/hostil',
    `Promise.all(['glove://ui/index.html', 'file:///etc/hostname'].map((url) =>
      fetch(url).then(() => url + ': leu', () => url + ': recusado')))`,
  );
  expect(reads).toEqual(['glove://ui/index.html: recusado', 'file:///etc/hostname: recusado']);

  // `<webview>` não vira um WebContents: fica um elemento qualquer, sem a API.
  const webview = await inPage(
    app,
    '/hostil',
    `(() => {
      const element = document.createElement('webview');
      element.setAttribute('src', 'glove://ui/index.html');
      document.body.append(element);
      return typeof element.getWebContentsId;
    })()`,
  );
  expect(webview).toBe('undefined');

  for (const target of ['glove://ui/index.html', 'file:///etc/hostname']) {
    await inPage(app, '/hostil', `location.href = ${JSON.stringify(target)}; true`);
    // Uma navegação recusada não muda o endereço; dá tempo de ela acontecer, se fosse aceita.
    await ui.waitForTimeout(500);
    await expect(ui.getByLabel('Barra de endereço')).toHaveValue(address);
  }
  const contents = await app.evaluate(({ webContents }) =>
    webContents.getAllWebContents().map((c) => c.getURL()),
  );
  expect(contents.filter((url) => url.startsWith('file:'))).toEqual([]);
  expect(contents.filter((url) => url.startsWith('glove://ui/'))).toHaveLength(1);
});
