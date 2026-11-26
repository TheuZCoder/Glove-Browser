import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer as createHttpServer, type Server } from 'node:http';
import { createServer as createTcpServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect, test, type Browser, type Page } from '@playwright/test';

// Fase 7, item 7 (FEAT-050). Abre o Glove já empacotado pelo electron-builder, como o usuário
// recebe, e confere o básico: a janela abre, carrega uma página, as listas de filtros embutidas
// carregam e o processo fecha limpo. O app empacotado tem os fusíveis do Electron ligados (sem
// `--inspect`), então o teste fala com ele pelo protocolo do Chromium (CDP), não pelo
// `_electron` do Playwright.
//
// Pasta do app: `GLOVE_SMOKE_APP` (o executável), ou o que o electron-builder deixou em
// `release/*-unpacked`. Rode depois de `npm run dist:win`, `npm run dist:linux` ou
// `npx electron-builder --dir`.

const REPOSITORY_ROOT = resolve(__dirname, '../..');
const EXECUTABLES = ['glove-browser', 'Glove Browser.exe', 'Glove Browser'];

function findExecutable(): string | null {
  const fromEnv = process.env.GLOVE_SMOKE_APP;
  if (fromEnv) return existsSync(fromEnv) ? fromEnv : null;
  const release = join(REPOSITORY_ROOT, 'release');
  if (!existsSync(release)) return null;
  for (const folder of readdirSync(release).filter((name) => name.endsWith('-unpacked'))) {
    for (const name of EXECUTABLES) {
      const path = join(release, folder, name);
      if (existsSync(path)) return path;
    }
  }
  return null;
}

const executable = findExecutable();

/** O executável; os testes são pulados antes de chegar aqui quando ele não existe. */
function packagedApp(): string {
  if (executable === null) throw new Error('Nenhum Glove empacotado.');
  return executable;
}

function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createTcpServer();
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => {
        done(port);
      });
    });
  });
}

function startPageServer(): Promise<Server> {
  const server = createHttpServer((_request, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end('<title>Pagina de fumaça</title><body>ok</body>');
  });
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => {
      done(server);
    }),
  );
}

async function connect(port: number, app: ChildProcess): Promise<Browser> {
  const deadline = Date.now() + 30_000;
  for (;;) {
    if (app.exitCode !== null)
      throw new Error(`O Glove fechou ao abrir (código ${String(app.exitCode)}).`);
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${String(port)}`);
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((done) => setTimeout(done, 250));
    }
  }
}

async function gloveUi(browser: Browser): Promise<Page> {
  let ui: Page | undefined;
  await expect
    .poll(
      () => {
        ui = browser
          .contexts()
          .flatMap((context) => context.pages())
          .find((page) => page.url().startsWith('glove://ui/'));
        return ui !== undefined;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  if (!ui) throw new Error('A interface do Glove não abriu.');
  return ui;
}

function exited(app: ChildProcess): Promise<number | null> {
  if (app.exitCode !== null) return Promise.resolve(app.exitCode);
  return new Promise((done) => {
    app.once('exit', (code) => {
      done(code);
    });
  });
}

test.skip(executable === null, 'Nenhum Glove empacotado: rode o electron-builder antes.');

test('o pacote traz as listas de filtros e, se houver, o tor', () => {
  const resources = join(resolve(packagedApp(), '..'), 'resources');
  expect(existsSync(join(resources, 'app.asar'))).toBe(true);
  expect(existsSync(join(resources, 'filters', 'filters.json'))).toBe(true);
  // O tor só entra quando `npm run tor:fetch` baixou (o dist:win e o dist:linux baixam).
  const tor = join(resources, 'tor');
  if (existsSync(tor)) {
    const binary = join(tor, 'tor', process.platform === 'win32' ? 'tor.exe' : 'tor');
    expect(existsSync(binary), binary).toBe(true);
  }
});

test('o Glove empacotado abre, carrega uma página, protege e fecha limpo', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-smoke-'));
  const server = await startPageServer();
  const { port: pagePort } = server.address() as AddressInfo;
  const debugPort = await freePort();
  const output: string[] = [];
  const app = spawn(
    packagedApp(),
    [
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      `--user-data-dir=${userDataDir}`,
      `--remote-debugging-port=${String(debugPort)}`,
      '--host-resolver-rules=MAP *.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  app.stdout.on('data', (chunk: Buffer) => output.push(chunk.toString()));
  app.stderr.on('data', (chunk: Buffer) => output.push(chunk.toString()));
  let browser: Browser | null = null;
  try {
    browser = await connect(debugPort, app);
    const ui = await gloveUi(browser);
    await expect(ui.locator('.tab').first()).toBeVisible();

    // As listas embutidas (extraResources) carregaram: a proteção fica pronta.
    await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
      timeout: 45_000,
    });

    await ui.getByLabel('Barra de endereço').fill(`http://smoke.test:${String(pagePort)}/`);
    await ui.getByLabel('Barra de endereço').press('Enter');
    await expect(ui.getByRole('tab', { name: /Pagina de fumaça/ })).toBeVisible();

    // Fechar a última janela encerra o processo (RF-RES-06), sem travar nem cair.
    await ui.evaluate(() => {
      (globalThis as unknown as { close: () => void }).close();
    });
    expect(await exited(app), output.join('')).toBe(0);
  } finally {
    await browser?.close().catch(() => undefined);
    if (app.exitCode === null) {
      app.kill();
      await exited(app);
    }
    await new Promise((done) => server.close(done));
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5 });
  }
});
