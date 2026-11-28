import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-094: "Esconder este elemento" no menu do botão direito grava a regra pessoal, que vale
// na hora e nas próximas visitas.

test.use({
  pages: {
    '/': `<title>Notícia</title>
      <aside id="lateral"><div class="anuncio" style="height:120px;font-size:40px">COMPRE JÁ</div></aside>
      <p>texto da notícia</p>`,
  },
});

/** O menu nativo e a pergunta não aparecem para o Playwright: o teste os troca no principal. */
async function stubMenuAndDialog(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ Menu, dialog }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu = this;
    };
    dialog.showMessageBox = (() =>
      Promise.resolve({ response: 0, checkboxChecked: false })) as typeof dialog.showMessageBox;
  });
}

function page(app: ElectronApplication, code: string): Promise<unknown> {
  return app.evaluate(async ({ BrowserWindow }, script) => {
    const [window] = BrowserWindow.getAllWindows();
    const view = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    return view?.webContents.executeJavaScript(script);
  }, code);
}

async function rightClickAd(app: ElectronApplication): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const contents = (window?.contentView.children[0] as Electron.WebContentsView | undefined)
      ?.webContents;
    if (!contents) return;
    const { x, y } = (await contents.executeJavaScript(
      '(() => { const r = document.querySelector(".anuncio").getBoundingClientRect(); return { x: Math.round(r.left + 20), y: Math.round(r.top + 20) }; })()',
    )) as { x: number; y: number };
    contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'right', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'right', clickCount: 1 });
  });
}

function chooseHide(app: ElectronApplication): Promise<boolean> {
  return app.evaluate(() => {
    const menu = (globalThis as { lastMenu?: Electron.Menu }).lastMenu;
    const item = menu?.items.find((entry) => entry.label === 'Esconder este elemento…');
    item?.click();
    return item !== undefined;
  });
}

const adVisible = (app: ElectronApplication) =>
  page(app, 'getComputedStyle(document.querySelector(".anuncio")).display !== "none"');

test('esconder pelo menu: some na hora e continua escondido ao recarregar', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenuAndDialog(app);
  await navigate(ui, server.url('/', 'jornal.test'));
  await expect(ui.getByRole('tab', { name: /^Notícia/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  expect(await adVisible(app)).toBe(true);

  await rightClickAd(app);
  await expect.poll(() => chooseHide(app)).toBe(true);
  await expect.poll(() => adVisible(app)).toBe(false);

  // A regra ficou nas regras pessoais: recarregar não traz o anúncio de volta.
  await page(app, 'window.antes = true; location.reload()');
  await expect
    .poll(() => page(app, 'window.antes === undefined && document.readyState === "complete"'))
    .toBe(true);
  await expect.poll(() => adVisible(app), { timeout: 5_000 }).toBe(false);
  expect(await page(app, 'document.body.innerText')).toContain('texto da notícia');
});
