import type { ElectronApplication, Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, openPrivateWindow, test } from './glove-app';

// Fase 7, item 4. Abre e fecha abas e janelas privadas em série e confere que o processo
// principal volta ao que era: as mesmas views, janelas, processos e ouvintes, e o heap do
// Node sem crescer além de uma folga. Um vazamento por aba ou por janela aparece aqui.

const TAB_CYCLES = 40;
const PRIVATE_WINDOW_CYCLES = 10;
/** Folga do heap do principal depois do GC; um vazamento por aba passaria disso nas 40 voltas. */
const HEAP_SLACK_BYTES = 4 * 1024 * 1024;

test.use({
  launchArgs: ['--js-flags=--expose-gc'],
  pages: {
    '/': '<title>Inicio</title><body>inicio</body>',
    '/a': '<title>Pagina a</title><script>localStorage.setItem("x", "1")</script>',
    '/b': '<title>Pagina b</title><body><iframe src="/a"></iframe></body>',
  },
});

type Footprint = {
  webContents: number;
  windows: number;
  processes: number;
  listeners: number;
  heapUsed: number;
};

/** O que o principal guarda agora, depois de um GC completo. */
function footprint(app: ElectronApplication): Promise<Footprint> {
  return app.evaluate(({ app: electronApp, BrowserWindow, ipcMain, session, webContents }) => {
    const countListeners = (emitter: NodeJS.EventEmitter) =>
      emitter.eventNames().reduce((sum, name) => sum + emitter.listenerCount(name), 0);
    const { gc } = globalThis as unknown as { gc?: () => void };
    gc?.();
    gc?.();
    return {
      webContents: webContents.getAllWebContents().length,
      windows: BrowserWindow.getAllWindows().length,
      processes: electronApp.getAppMetrics().length,
      listeners:
        countListeners(electronApp) +
        countListeners(ipcMain) +
        countListeners(session.fromPartition('persist:glove-browsing')),
      heapUsed: process.memoryUsage().heapUsed,
    };
  });
}

/** Abre uma aba com o endereço, espera carregar e a fecha. */
function openAndCloseTab(ui: Page, url: string): Promise<void> {
  return ui.evaluate(async (address) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const before = await glove.browser.getState();
    if (!before.ok) throw new Error('estado indisponível');
    const known = new Set(before.value.tabs.map(({ id }) => id));
    await glove.tabs.open(address);
    for (;;) {
      const state = await glove.browser.getState();
      if (!state.ok) throw new Error('estado indisponível');
      const tab = state.value.tabs.find(({ id }) => !known.has(id));
      if (tab && !tab.isLoading && tab.url.startsWith(address)) {
        await glove.tabs.close(tab.id);
        return;
      }
      await new Promise((done) => setTimeout(done, 20));
    }
  }, url);
}

async function openAndClosePrivateWindow(app: ElectronApplication, ui: Page): Promise<void> {
  const privateUi = await openPrivateWindow(app, ui);
  const closed = privateUi.waitForEvent('close');
  await privateUi.evaluate(() => {
    (globalThis as unknown as { close: () => void }).close();
  });
  await closed;
}

async function cycle(
  app: ElectronApplication,
  ui: Page,
  url: (path: string) => string,
  tabs: number,
  windows: number,
) {
  for (let index = 0; index < tabs; index += 1) {
    await openAndCloseTab(ui, url(index % 2 === 0 ? '/a' : '/b'));
  }
  for (let index = 0; index < windows; index += 1) {
    await openAndClosePrivateWindow(app, ui);
  }
}

test('abrir e fechar abas e janelas privadas não deixa nada para trás', async ({
  glove: { app, ui },
  server,
}) => {
  test.setTimeout(120_000);
  const url = (path: string) => server.url(path);
  // Aquecimento: caches, módulos e o primeiro processo de cada tipo ficam fora da conta.
  await cycle(app, ui, url, 4, 2);
  const baseline = await footprint(app);
  expect(baseline.heapUsed).toBeGreaterThan(0);

  await cycle(app, ui, url, TAB_CYCLES, PRIVATE_WINDOW_CYCLES);

  // Processos e views fecham um pouco depois da aba; espera as contagens voltarem (o heap
  // é conferido à parte, com folga).
  await expect
    .poll(async () => ({ ...(await footprint(app)), heapUsed: baseline.heapUsed }), {
      timeout: 15_000,
    })
    .toEqual(baseline);
  const after = await footprint(app);
  expect(after.heapUsed - baseline.heapUsed).toBeLessThan(HEAP_SLACK_BYTES);
});
