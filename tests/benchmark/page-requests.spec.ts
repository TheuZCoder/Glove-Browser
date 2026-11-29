import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { test as base } from '../e2e/glove-app';
import { median } from './benchmark-report';
import { UnattachedGlove } from './unattached-glove';

// Medição do custo de CPU dos pedidos de uma página (rotina de RAM e CPU, 2026-11-29): uma
// página com muitas imagens pequenas, como uma vitrine ou um feed, carregada algumas vezes.
// Conta os segundos de CPU do processo principal (que recebe os eventos de `webRequest`) e do
// serviço de rede. Resultados em `docs/benchmarks/README.md`.
// Fora da suíte de sempre; rode com `GLOVE_MEASURE=requests`:
//
//   npm run build && GLOVE_MEASURE=requests xvfb-run -a npx playwright test -c playwright.benchmark.config.ts page-requests

const IMAGES = 300;
/** A primeira carga aquece o motor de filtros e o JIT; as outras medem. */
const LOADS = 6;

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>';

/** Uma página por carga, com imagens de nomes próprios: nada vem do cache. */
function pages(): Record<string, string> {
  const all: Record<string, string> = { '/': '<title>Inicio</title>' };
  for (let load = 0; load < LOADS; load += 1) {
    const images = Array.from({ length: IMAGES }, (_, index) => `/c${load}-${index}.svg`);
    for (const image of images) all[image] = SVG;
    all[`/vitrine${load}`] =
      `<!doctype html><title>Vitrine</title>${images.map((src) => `<img src="${src}">`).join('')}`;
  }
  return all;
}

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-requests-'));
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

test.use({ pages: pages() });
test.skip(process.env.GLOVE_MEASURE !== 'requests', 'medição: rode com GLOVE_MEASURE=requests');
test.setTimeout(180_000);

type CpuByType = Record<string, number>;

/** Segundos de CPU acumulados do processo principal e do serviço de rede. */
function cpuByType(glove: UnattachedGlove): Promise<CpuByType> {
  return glove.evaluate(({ app }) => {
    const total: Record<string, number> = {};
    for (const { type, cpu } of app.getAppMetrics()) {
      if (type === 'Browser' || type === 'Utility') {
        total[type] = (total[type] ?? 0) + (cpu.cumulativeCPUUsage ?? 0);
      }
    }
    return total;
  });
}

/** Carrega a página na aba ativa e espera a última imagem. */
async function load(glove: UnattachedGlove, address: string): Promise<number> {
  const started = performance.now();
  await glove.evaluateInUi(async (url) => {
    const { glove: api } = globalThis as unknown as { glove: GloveAPI };
    await api.tabs.navigate(url);
  }, address);
  await glove.evaluate(async ({ webContents }, url) => {
    const page = () => webContents.getAllWebContents().find((c) => c.getURL() === url);
    for (;;) {
      const current = page();
      if (current && !current.isLoading()) return;
      await new Promise((done) => setTimeout(done, 20));
    }
  }, address);
  return performance.now() - started;
}

test(`CPU para carregar uma página com ${IMAGES} imagens`, async ({ bench, server }) => {
  const main: number[] = [];
  const network: number[] = [];
  const durations: number[] = [];
  for (let index = 0; index < LOADS; index += 1) {
    const before = await cpuByType(bench);
    const duration = await load(bench, server.url(`/vitrine${index}`, 'vitrine.test'));
    const after = await cpuByType(bench);
    if (index === 0) continue;
    main.push(((after.Browser ?? 0) - (before.Browser ?? 0)) * 1000);
    network.push(((after.Utility ?? 0) - (before.Utility ?? 0)) * 1000);
    durations.push(duration);
  }
  console.warn(
    JSON.stringify({
      mainCpuMs: median(main),
      networkCpuMs: median(network),
      loadMs: median(durations),
      main: main.map(Math.round),
      network: network.map(Math.round),
    }),
  );
});
