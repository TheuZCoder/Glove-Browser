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
import type { GloveAPI } from '../../src/contracts/glove-api';

const REPOSITORY_ROOT = resolve(__dirname, '../..');

/** Páginas servidas localmente para os testes; nada sai para a internet. */
export type TestPages = Record<string, string>;

type GloveFixtures = {
  pages: TestPages;
  /** Opções de linha de comando a mais para o Glove neste teste. */
  launchArgs: string[];
  /** `host` permite simular sites diferentes: todo `*.test` aponta para o servidor local. */
  server: { url: (path: string, host?: string) => string };
  /** `userDataDir` é o perfil descartável do teste, para conferir o que foi gravado em disco. */
  glove: { app: ElectronApplication; ui: Page; userDataDir: string };
  /** Perfil para testes que fecham e reabrem o Glove; `launch` abre nele. */
  profile: ReusableProfile;
};

type ReusableProfile = {
  dir: string;
  launch: (launchArgs?: readonly string[]) => Promise<{ app: ElectronApplication; ui: Page }>;
};

/** O tipo de cada arquivo pelo fim do endereço; o resto é página. */
const CONTENT_TYPES: Record<string, string> = {
  js: 'text/javascript; charset=utf-8',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
};

function startServer(pages: TestPages): Promise<Server> {
  const server = createServer((request, response) => {
    const body = pages[request.url ?? '/'];
    response.statusCode = body === undefined ? 404 : 200;
    const extension = /\.(\w+)$/.exec(request.url ?? '')?.[1] ?? '';
    response.setHeader('content-type', CONTENT_TYPES[extension] ?? 'text/html; charset=utf-8');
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

  launchArgs: [[], { option: true }],

  server: async ({ pages }, use) => {
    const server = await startServer(pages);
    const { port } = server.address() as AddressInfo;
    await use({ url: (path, host = '127.0.0.1') => `http://${host}:${port}${path}` });
    await new Promise((done) => server.close(done));
  },

  glove: async ({ launchArgs }, use) => {
    // Cada teste usa um perfil novo: nenhuma preferência ou cache vaza entre testes.
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-e2e-'));
    const { app, ui } = await launchGlove(userDataDir, launchArgs);
    await use({ app, ui, userDataDir });
    await app.close();
    removeProfile(userDataDir);
  },

  // O Playwright só entrega fixtures pedidas por desestruturação; este não usa nenhuma.
  // eslint-disable-next-line no-empty-pattern
  profile: async ({}, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'glove-profile-'));
    const opened: ElectronApplication[] = [];
    await use({
      dir,
      launch: async (launchArgs = []) => {
        const glove = await launchGlove(dir, launchArgs);
        opened.push(glove.app);
        return glove;
      },
    });
    // O teste que falha no meio deixa o Glove aberto. Com o processo vivo, o Windows não apaga
    // o perfil (EBUSY), e esse erro escondia a falha de verdade.
    await Promise.all(opened.map((app) => app.close().catch(() => undefined)));
    removeProfile(dir);
  },
});

/**
 * Apaga um perfil temporário. No Windows o Chromium solta os arquivos um instante depois de
 * fechar; se ainda assim não sair, sobra uma pasta no temporário, o que não é falha do teste.
 */
export function removeProfile(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (error) {
    console.warn(`Perfil temporário não apagado: ${dir}`, error);
  }
}

/**
 * Opções do Playwright para abrir o Glove com o perfil dado. Também usadas pelo benchmark
 * (FEAT-037), que mede a partida sem a espera de `launchGlove`.
 */
export function gloveLaunchOptions(
  userDataDir: string,
  launchArgs: readonly string[] = [],
): NonNullable<Parameters<typeof electron.launch>[0]> {
  const runningAsRoot = process.getuid?.() === 0;
  return {
    executablePath: electronPath as unknown as string,
    args: [
      ...(runningAsRoot ? ['--no-sandbox'] : []),
      `--user-data-dir=${userDataDir}`,
      // Sites de teste resolvem para o servidor local; qualquer outro host falha na hora, então
      // o que o bloqueador deixa passar não depende da internet.
      '--host-resolver-rules=MAP *.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ...launchArgs,
      REPOSITORY_ROOT,
    ],
    cwd: REPOSITORY_ROOT,
    // O Playwright emula `prefers-color-scheme: light` por padrão; quem decide é a Aparência
    // do Glove (FEAT-065).
    colorScheme: null,
  };
}

/** Abre o Glove com o perfil dado; serve também para reabrir o mesmo perfil num teste. */
export async function launchGlove(
  userDataDir: string,
  launchArgs: readonly string[] = [],
): Promise<{ app: ElectronApplication; ui: Page }> {
  const app = await electron.launch(gloveLaunchOptions(userDataDir, launchArgs));
  // Com abas restauradas, a página de uma aba pode aparecer antes da interface.
  let ui: Page | undefined;
  await expect
    .poll(() => {
      ui = app.windows().find((candidate) => candidate.url().startsWith('glove://ui/'));
      return ui !== undefined;
    })
    .toBe(true);
  if (!ui) throw new Error('A interface do Glove não abriu.');
  await ui.locator('.tab').first().waitFor();
  return { app, ui };
}

import { expect } from '@playwright/test';

export { expect };

/** Quantas views nativas (páginas) estão na janela agora. */
export function visiblePageViews(app: ElectronApplication): Promise<number> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    return window?.contentView.children.length ?? -1;
  });
}

/** Bloqueios na página da aba ativa, lidos do estado publicado à UI, e se ela ainda carrega. */
export function activePage(ui: Page): Promise<{ blocked: number; loading: boolean } | null> {
  return ui.evaluate(async () => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const result = await glove.browser.getState();
    if (!result.ok) return null;
    const tab = result.value.tabs.find(({ id }) => id === result.value.activeTabId);
    return tab ? { blocked: tab.blocked.ads + tab.blocked.trackers, loading: tab.isLoading } : null;
  });
}

export async function navigate(ui: Page, address: string): Promise<void> {
  await ui.getByLabel('Barra de endereço').fill(address);
  await ui.getByLabel('Barra de endereço').press('Enter');
}

/** Abre uma janela privada a partir de `ui` e devolve a UI dela. */
export async function openPrivateWindow(app: ElectronApplication, ui: Page): Promise<Page> {
  const known = new Set(app.windows());
  await ui.getByRole('button', { name: 'Nova janela privada' }).click();
  let opened: Page | undefined;
  await expect
    .poll(async () => {
      for (const candidate of app.windows()) {
        if (known.has(candidate)) continue;
        if ((await candidate.getByTestId('private-badge').count()) > 0) opened = candidate;
      }
      return opened !== undefined;
    })
    .toBe(true);
  if (!opened) throw new Error('A janela privada não abriu.');
  return opened;
}
