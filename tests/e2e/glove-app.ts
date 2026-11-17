import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  _electron as electron,
  test as base,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import electronPath from 'electron';

const REPOSITORY_ROOT = resolve(__dirname, '../..');

/** Páginas servidas localmente para os testes; nada sai para a internet. */
export type TestPages = Record<string, string>;

type GloveFixtures = {
  pages: TestPages;
  server: { url: (path: string) => string };
  glove: { app: ElectronApplication; ui: Page };
};

function startServer(pages: TestPages): Promise<Server> {
  const server = createServer((request, response) => {
    const body = pages[request.url ?? '/'];
    response.statusCode = body === undefined ? 404 : 200;
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(body ?? 'não encontrado');
  });
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => {
      done(server);
    }),
  );
}

export const test = base.extend<GloveFixtures>({
  pages: [
    { '/': '<title>Inicio</title><body style="background:#fff">Pagina de teste</body>' },
    { option: true },
  ],

  server: async ({ pages }, use) => {
    const server = await startServer(pages);
    const { port } = server.address() as AddressInfo;
    await use({ url: (path) => `http://127.0.0.1:${port}${path}` });
    await new Promise((done) => server.close(done));
  },

  // O Playwright exige desestruturar as fixtures, mesmo quando nenhuma é usada.
  // eslint-disable-next-line no-empty-pattern
  glove: async ({}, use) => {
    // Cada teste usa um perfil novo: nenhuma preferência ou cache vaza entre testes.
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-e2e-'));
    const runningAsRoot = process.getuid?.() === 0;
    const app = await electron.launch({
      executablePath: electronPath as unknown as string,
      args: [
        ...(runningAsRoot ? ['--no-sandbox'] : []),
        `--user-data-dir=${userDataDir}`,
        REPOSITORY_ROOT,
      ],
      cwd: REPOSITORY_ROOT,
    });
    const ui = await app.firstWindow();
    await ui.locator('.tab').first().waitFor();
    await use({ app, ui });
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  },
});

export { expect } from '@playwright/test';

/** Quantas views nativas (páginas) estão na janela agora. */
export function visiblePageViews(app: ElectronApplication): Promise<number> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    return window?.contentView.children.length ?? -1;
  });
}

export async function navigate(ui: Page, address: string): Promise<void> {
  await ui.getByLabel('Barra de endereço').fill(address);
  await ui.getByLabel('Barra de endereço').press('Enter');
}
