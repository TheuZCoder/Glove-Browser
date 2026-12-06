import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-138: "Abrir link na janela Tor" no menu do botão direito. O tor falso (tests/fixtures)
// fala SOCKS5 e responde ele mesmo; os sites têm nome sem ponto, que só o "Tor" resolve.
const work = mkdtempSync(join(tmpdir(), 'glove-e2e-tor-link-'));
const control = join(work, 'control');
const hostsLog = join(work, 'hosts');
process.env.FAKE_TOR_CONTROL = control;
process.env.FAKE_TOR_LOG = hostsLog;
process.env.FAKE_TOR_DELAY_MS = '200';

test.use({
  launchArgs: [`--glove-test-tor=${resolve(__dirname, '../fixtures/fake-tor.mjs')}`],
  pages: {
    '/': `<title>Origem</title>
      <a id="primeiro" href="http://primeiro-pelo-tor/" style="display:block;font-size:40px">um</a>
      <a id="segundo" href="http://segundo-pelo-tor/" style="display:block;font-size:40px">dois</a>`,
  },
});

test.beforeEach(() => {
  writeFileSync(control, 'ok');
  rmSync(hostsLog, { force: true });
});

test.afterAll(() => {
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const requestedHosts = () =>
  existsSync(hostsLog) ? readFileSync(hostsLog, 'utf8').split('\n').filter(Boolean) : [];

/** O menu nativo não aparece para o Playwright: o teste guarda o menu montado no principal. */
async function stubMenu(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastMenu?: Electron.Menu }).lastMenu = this;
    };
  });
}

/** Clique direito no link `id` da página de origem (na janela normal) e escolhe o item do menu. */
async function chooseOnLink(app: ElectronApplication, id: string, label: string): Promise<void> {
  await app.evaluate(() => {
    delete (globalThis as { lastMenu?: Electron.Menu }).lastMenu;
  });
  await app.evaluate(async ({ BrowserWindow }, linkId) => {
    // A janela Tor aberta pelo teste também está na lista: a origem é a página de título "Origem".
    const contents = BrowserWindow.getAllWindows()
      .map(
        (window) =>
          (window.contentView.children[0] as Electron.WebContentsView | undefined)?.webContents,
      )
      .find((page) => page?.getTitle() === 'Origem');
    if (!contents) throw new Error('A página de origem sumiu.');
    const { x, y } = (await contents.executeJavaScript(
      `(() => { const r = document.getElementById(${JSON.stringify(linkId)}).getBoundingClientRect(); return { x: Math.round(r.left + 10), y: Math.round(r.top + 10) }; })()`,
    )) as { x: number; y: number };
    contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'right', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'right', clickCount: 1 });
  }, id);
  await expect
    .poll(() =>
      app.evaluate((_electron, itemLabel) => {
        const menu = (globalThis as { lastMenu?: Electron.Menu }).lastMenu;
        const item = menu?.items.find((entry) => entry.label === itemLabel);
        item?.click();
        return item !== undefined;
      }, label),
    )
    .toBe(true);
}

async function torWindows(app: ElectronApplication): Promise<Page[]> {
  const found: Page[] = [];
  for (const candidate of app.windows()) {
    if ((await candidate.getByTestId('tor-badge').count()) > 0) found.push(candidate);
  }
  return found;
}

test('CA-02/CA-03: o link vai para uma janela Tor nova, e o seguinte para uma aba dela', async ({
  glove: { app, ui },
  server,
}) => {
  await stubMenu(app);
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: /Origem/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await chooseOnLink(app, 'primeiro', 'Abrir link na janela Tor');
  await expect.poll(async () => (await torWindows(app)).length).toBe(1);
  const [torUi] = await torWindows(app);
  if (!torUi) throw new Error('A janela Tor não abriu.');
  await expect(torUi.getByRole('tab', { name: /^tor:primeiro-pelo-tor\|/ })).toBeVisible({
    timeout: 15_000,
  });

  // A janela normal fica como estava: nenhuma aba nova nela.
  await expect(ui.getByRole('tab')).toHaveCount(1);

  await chooseOnLink(app, 'segundo', 'Abrir link na janela Tor');
  await expect(torUi.getByRole('tab', { name: /^tor:segundo-pelo-tor\|/ })).toBeVisible({
    timeout: 15_000,
  });
  expect(await torWindows(app)).toHaveLength(1);
  await expect(torUi.getByRole('tab')).toHaveCount(2);
  await expect(ui.getByRole('tab')).toHaveCount(1);
  expect(requestedHosts()).toEqual(
    expect.arrayContaining(['primeiro-pelo-tor', 'segundo-pelo-tor']),
  );
});
