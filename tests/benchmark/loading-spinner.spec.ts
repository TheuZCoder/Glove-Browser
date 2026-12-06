import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

/** Espera depois de abrir e duração da janela medida; `GLOVE_SPINNER_FIRST=1` mede os 5 s iniciais. */
const FIRST_SECONDS = process.env.GLOVE_SPINNER_FIRST === '1';
// Medição da FEAT-136 (rotina de RAM e CPU, 2026-12-06): uma aba que não termina de carregar
// (uma imagem que o servidor nunca entrega), com o ícone de carregando à vista. Conta a CPU do
// processo principal, da interface e da GPU. Resultados em `docs/benchmarks/README.md`. Fora da
// suíte de sempre; rode com `GLOVE_MEASURE=spinner`:
//
//   npm run build && GLOVE_MEASURE=spinner xvfb-run -a npx playwright test -c playwright.benchmark.config.ts loading-spinner

const SETTLE_MS = FIRST_SECONDS ? 300 : 3_000;
const WINDOW_MS = FIRST_SECONDS ? 4_500 : 20_000;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-spinner-'));
    const glove = await UnattachedGlove.launch(userDataDir, launchArgs);
    try {
      await glove.waitForUi();
      await use(glove);
    } finally {
      await glove.close();
      rmSync(userDataDir, { recursive: true, force: true });
    }
  },
});

test.skip(process.env.GLOVE_MEASURE !== 'spinner', 'medição: rode com GLOVE_MEASURE=spinner');
test.setTimeout(120_000);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Cpu = { main: number; ui: number; gpu: number };

function cpu(glove: UnattachedGlove): Promise<Cpu> {
  return glove.evaluate(({ app, webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().startsWith('glove://ui/'));
    const uiPid = ui?.getOSProcessId();
    const metrics = app.getAppMetrics();
    const usage = (match: (metric: (typeof metrics)[number]) => boolean) =>
      metrics.find(match)?.cpu.cumulativeCPUUsage ?? 0;
    return {
      main: usage(({ type }) => type === 'Browser'),
      ui: usage(({ pid }) => pid === uiPid),
      gpu: usage(({ type }) => type === 'GPU'),
    };
  });
}

test('aba que não termina de carregar: CPU em 20 s', async ({ bench }) => {
  const hanging: ServerResponse[] = [];
  const server = createServer((request, response) => {
    if (request.url === '/pendente') {
      hanging.push(response);
      response.writeHead(200, { 'content-type': 'image/png' });
      return;
    }
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end('<title>Carregando</title><p>texto</p><img src="/pendente">');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  const tabs = Number(process.env.GLOVE_SPINNER_TABS ?? '1');
  try {
    for (let index = 0; index < tabs; index += 1) {
      await bench.evaluateInUi(
        async ({ url, first }) => {
          const { glove } = globalThis as unknown as { glove: GloveAPI };
          // Sem esperar: a carga não termina nunca.
          void (first ? glove.tabs.navigate(url) : glove.tabs.open(url));
          await Promise.resolve();
        },
        { url: `http://site${String(index)}.test:${String(port)}/`, first: index === 0 },
      );
    }
    await wait(SETTLE_MS);
    const before = await cpu(bench);
    await wait(WINDOW_MS);
    const after = await cpu(bench);
    const ms = (key: keyof Cpu) => Math.round((after[key] - before[key]) * 1000);
    console.warn(JSON.stringify({ mainCpuMs: ms('main'), uiCpuMs: ms('ui'), gpuCpuMs: ms('gpu') }));
  } finally {
    for (const response of hanging) response.destroy();
    server.close();
  }
});
