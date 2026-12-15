import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-085: menu do botão direito e links abertos em segundo plano.

test.use({
  pages: {
    '/': '<title>Origem</title><a id="link" href="/destino" style="display:block;font-size:40px">destino</a>',
    '/destino': '<title>Destino</title>chegou',
  },
});

test('a página tem menu do botão direito', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  expect(await pageListeners(app, 'context-menu')).toBeGreaterThan(0);
});

test('clique do meio num link abre a aba em segundo plano, ao lado', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: /Origem/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  const contentsBefore = await allContents(app);

  await middleClickLink(app);

  // FEAT-102: a aba nova espera, com o nome do site, sem página na memória.
  const waiting = ui.getByRole('tab', { name: /127\.0\.0\.1/ });
  await expect(waiting).toBeVisible();
  await expect(ui.getByRole('tab', { name: /Origem/, selected: true })).toBeVisible();
  expect(await allContents(app)).toBe(contentsBefore);

  await waiting.click();
  await expect(ui.getByRole('tab', { name: /Destino/, selected: true })).toBeVisible();
  expect(await allContents(app)).toBe(contentsBefore + 1);
});

function allContents(app: ElectronApplication): Promise<number> {
  return app.evaluate(({ webContents }) => webContents.getAllWebContents().length);
}

function pageListeners(app: ElectronApplication, event: string): Promise<number> {
  return app.evaluate(({ BrowserWindow }, name) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    return page?.webContents.listenerCount(name) ?? 0;
  }, event);
}

async function middleClickLink(app: ElectronApplication): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    const contents = page?.webContents;
    if (!contents) return;
    const { x, y } = (await contents.executeJavaScript(
      '(() => { const r = document.getElementById("link").getBoundingClientRect(); return { x: Math.round(r.left + 10), y: Math.round(r.top + 10) }; })()',
    )) as { x: number; y: number };
    contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'middle', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'middle', clickCount: 1 });
  });
}

// FEAT-164: endereço escrito como texto, sem link, abre em nova aba pelo menu.
test.describe('endereço selecionado', () => {
  test.use({
    pages: {
      '/': '<title>Origem</title><p id="texto" style="font-size:40px">veja <span id="endereco">ENDERECO</span> agora</p>',
      '/destino': '<title>Destino</title>chegou',
    },
  });

  test('CA-01/CA-03: o menu oferece abrir o endereço selecionado e ele abre ao lado', async ({
    glove: { app, ui },
    server,
  }) => {
    await stubPageMenu(app);
    await navigate(ui, server.url('/'));
    await expect(ui.getByRole('tab', { name: /Origem/ })).toBeVisible();
    await expect.poll(() => visiblePageViews(app)).toBe(1);
    const address = `(${server.url('/destino')}).`;
    await rightClickSelected(app, address);

    const label = `Abrir "${address.slice(0, 24)}…" em nova aba`;
    await expect
      .poll(() => pageMenuLabels(app))
      .toEqual([label, 'Copiar', expect.any(String), 'Esconder este elemento…']);
    await choosePageMenu(app, label);

    const waiting = ui.getByRole('tab', { name: /127\.0\.0\.1/ });
    await expect(waiting).toBeVisible();
    await expect(ui.getByRole('tab', { name: /Origem/, selected: true })).toBeVisible();
    await waiting.click();
    await expect(ui.getByRole('tab', { name: /Destino/, selected: true })).toBeVisible();
  });

  test('CA-04: texto comum selecionado não ganha o item', async ({
    glove: { app, ui },
    server,
  }) => {
    await stubPageMenu(app);
    await navigate(ui, server.url('/'));
    await expect.poll(() => visiblePageViews(app)).toBe(1);
    await rightClickSelected(app, 'package.json');
    await expect
      .poll(() => pageMenuLabels(app))
      .toEqual([
        'Copiar',
        expect.stringMatching(/^Pesquisar "package\.json" no /),
        'Esconder este elemento…',
      ]);
  });
});

/** O menu nativo não aparece para o Playwright: o teste guarda o menu montado no principal. */
async function stubPageMenu(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu = this;
    };
  });
}

function pageMenuLabels(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(
    () =>
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu?.items
        .filter((item) => item.type !== 'separator')
        .map((item) => item.label) ?? [],
  );
}

async function choosePageMenu(app: ElectronApplication, label: string): Promise<void> {
  await app.evaluate((_electron, itemLabel) => {
    const item = (globalThis as { lastMenu?: Electron.Menu }).lastMenu?.items.find(
      (entry) => entry.label === itemLabel,
    );
    if (!item) throw new Error(`Sem o item ${itemLabel}.`);
    (item.click as () => void)();
  }, label);
}

/** Escreve o texto na página, seleciona e clica com o botão direito em cima da seleção. */
async function rightClickSelected(app: ElectronApplication, text: string): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }, value) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    const contents = page?.webContents;
    if (!contents) return;
    const script = `(() => {
      const span = document.getElementById("endereco");
      span.textContent = ${JSON.stringify(value)};
      const range = document.createRange();
      range.selectNodeContents(span);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      const r = span.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    })()`;
    const { x, y } = (await contents.executeJavaScript(script)) as { x: number; y: number };
    contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'right', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'right', clickCount: 1 });
  }, text);
}
