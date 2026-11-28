import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, test as base } from '../e2e/glove-app';
import {
  findRegressions,
  measure,
  measureIdle,
  median,
  toMarkdown,
  type BenchmarkReport,
  type Measurement,
  type ProcessSample,
  type ScenarioId,
  type ScenarioResult,
} from './benchmark-report';
import { UnattachedGlove, waitFor } from './unattached-glove';

// FEAT-037 (RNF-PERF-01): mede o build de produção (`out/`) com as listas de filtros reais e
// páginas servidas localmente. Nada sai para a internet. Desde a FEAT-063, o Glove abre sem o
// Playwright conectado (`unattached-glove.ts`): com DevTools ligado, toda aba conta como visível.

const REPOSITORY_ROOT = resolve(__dirname, '../..');
const BUNDLED_ENGINE = join(REPOSITORY_ROOT, 'resources/filters/adblock-engine.bin');
const OUTPUT_DIR = join(REPOSITORY_ROOT, 'out/benchmark');

const STARTUP_RUNS = 5;
/** Depois de carregar, o Glove e as páginas assentam (GC, motor de filtros, layout). */
const SETTLE_MS = 5_000;
const MEMORY_SAMPLES = 3;
const IDLE_CPU_WINDOW_MS = 10_000;
/** Com a opção de teste, abas em segundo plano são suspensas depois deste tempo. */
const TEST_SUSPEND_AFTER_MS = 1_000;

/**
 * Página com o peso de um artigo simples: texto, lista e um script pequeno. Cada aba abre num
 * site diferente (`siteN.test`), então cada uma ganha seu processo, como na vida real.
 */
const ARTICLE_PAGE = `<!doctype html><title>Artigo</title>
<style>body{font:16px/1.5 sans-serif;max-width:40em;margin:auto}li{margin:.2em 0}</style>
<h1>Artigo de teste</h1>
${Array.from({ length: 60 }, (_, index) => `<p>Parágrafo ${index} com algum texto corrido para o layout ter trabalho de verdade.</p>`).join('')}
<ul>${Array.from({ length: 100 }, (_, index) => `<li><a href="#i${index}">Item ${index}</a></li>`).join('')}</ul>
<script>document.title = 'Artigo ' + location.hostname;</script>`;

/**
 * Trabalho de JavaScript típico de um site (objetos, ordenação, JSON, texto, DOM), sempre igual.
 * A página guarda em `window.runWorkload` a função que roda tudo e devolve os milissegundos.
 */
const WORKLOAD_PAGE = `<!doctype html><title>Carga</title><div id="raiz"></div><script>
function workload() {
  const items = [];
  for (let i = 0; i < 200000; i += 1) items.push({ id: i, name: 'item-' + (i * 7919 % 100003), score: (i * 31) % 997 });
  items.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
  const copy = JSON.parse(JSON.stringify(items.slice(0, 50000)));
  let text = '';
  for (const item of copy) text += item.name.toUpperCase().slice(0, 4);
  const root = document.getElementById('raiz');
  root.textContent = '';
  for (let i = 0; i < 2000; i += 1) { const li = document.createElement('li'); li.textContent = text.slice(i, i + 8); root.appendChild(li); }
  return root.childElementCount;
}
window.runWorkload = () => { const start = performance.now(); workload(); return performance.now() - start; };
</script>`;
const WORKLOAD_RUNS = 7;

/**
 * `GLOVE_BENCHMARK_ARGS="--opcao-a --opcao-b"` abre o Glove com opções do Chromium a mais, para
 * medir o efeito de uma opção antes de adotá-la.
 */
const EXTRA_ARGS = (process.env.GLOVE_BENCHMARK_ARGS ?? '').split(' ').filter(Boolean);

/** O Glove do cenário, num perfil novo, aberto sem ferramenta de teste conectada. */
const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-bench-'));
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

test.use({
  pages: { '/': '<title>Inicio</title>', '/artigo': ARTICLE_PAGE, '/carga': WORKLOAD_PAGE },
  launchArgs: EXTRA_ARGS,
});
test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

const results: ScenarioResult[] = [];

test.beforeAll(() => {
  if (!existsSync(BUNDLED_ENGINE)) {
    throw new Error(
      'Rode `npm run filters:build` antes: o benchmark mede o motor de filtros real.',
    );
  }
});

test.afterAll(() => {
  const report: BenchmarkReport = {
    version: 1,
    date: new Date().toISOString().slice(0, 10),
    platform: process.platform,
    arch: process.arch,
    cpus: cpus().length,
    electron: electronVersion(),
    memorySource: memorySource(),
    ...(EXTRA_ARGS.length > 0 ? { extraArgs: EXTRA_ARGS } : {}),
    scenarios: results,
  };
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(join(OUTPUT_DIR, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(OUTPUT_DIR, 'report.md'), `${toMarkdown(report)}\n`);
  console.warn(`\n${toMarkdown(report)}\n\nRelatório em ${OUTPUT_DIR}`);
  compareWithBaseline(report);
});

test('partida até a barra de endereço utilizável', async () => {
  const durations: number[] = [];
  for (let run = 0; run < STARTUP_RUNS; run += 1) {
    durations.push(await timeStartup());
  }
  record('startup', { value: median(durations), unit: 'ms', processes: null });
});

test('memória com 1 aba (nova guia)', async ({ bench }) => {
  await settle();
  recordMemory('one-tab', await sampleMemory(bench));
});

test('memória e CPU ociosa com 10 abas carregadas', async ({ bench, server }) => {
  await openSites(bench, 10, server.url);
  await settle();
  recordMemory('ten-tabs', await sampleMemory(bench));

  const idle = await sampleIdle(bench);
  record('idle-cpu', { value: idle.cpuPercent, unit: '%', processes: idle.processes });
  record('idle-wakeups', { value: idle.wakeupsPerSecond, unit: '/s', processes: idle.processes });
});

test.describe('com suspensão rápida', () => {
  /** O Glove do cenário, num perfil novo, aberto sem ferramenta de teste conectada. */
  const test = base.extend<{ bench: UnattachedGlove }>({
    bench: async ({ launchArgs }, use) => {
      const userDataDir = mkdtempSync(join(tmpdir(), 'glove-bench-'));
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

  test.use({
    launchArgs: [...EXTRA_ARGS, `--glove-test-suspend-after-ms=${TEST_SUSPEND_AFTER_MS}`],
  });

  test('memória com 10 abas, 9 suspensas', async ({ bench, server }) => {
    await openSites(bench, 10, server.url);
    // Só a aba da frente continua com página; as outras viraram suspensas.
    await expect.poll(() => pageContents(bench), { timeout: 30_000 }).toBe(1);
    await settle();
    recordMemory('ten-tabs-suspended', await sampleMemory(bench));
  });
});

test('memória com 30 abas carregadas', async ({ bench, server }) => {
  await openSites(bench, 30, server.url);
  await settle();
  recordMemory('thirty-tabs', await sampleMemory(bench));
});

test('tempo de uma carga de JavaScript na página', async ({ bench, server }) => {
  await openSites(bench, 1, (_path, host) => server.url('/carga', host));
  // A primeira rodada aquece o JIT; as outras medem.
  const durations = await bench.evaluate(async ({ webContents }, runs) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().includes('/carga'));
    if (!page) throw new Error('Página de carga não encontrada.');
    const all: number[] = [];
    for (let run = 0; run <= runs; run += 1) {
      all.push((await page.executeJavaScript('window.runWorkload()')) as number);
    }
    return all.slice(1);
  }, WORKLOAD_RUNS);
  record('js-workload', { value: Math.round(median(durations)), unit: 'ms', processes: null });
});

function record(id: ScenarioId, result: Omit<ScenarioResult, 'id'>): void {
  results.push({ id, ...result });
}

function recordMemory(id: ScenarioId, { memoryMb, processes, byType }: Measurement): void {
  record(id, { value: memoryMb, unit: 'MB', processes, byType });
}

/** Do pedido de abrir o processo até a barra de endereço aceitar texto, num perfil novo. */
async function timeStartup(): Promise<number> {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-bench-'));
  const started = performance.now();
  const glove = await UnattachedGlove.launch(userDataDir, EXTRA_ARGS);
  try {
    await waitFor(() =>
      glove
        .evaluateInUi(() => {
          const field = document.querySelector('input[aria-label="Barra de endereço"]');
          return field instanceof HTMLInputElement && !field.disabled && !field.readOnly;
        })
        .catch(() => false),
    );
    return Math.round(performance.now() - started);
  } finally {
    await glove.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

/**
 * Abre `count` sites em abas: a primeira na aba que já existe, as outras em abas novas, pela
 * mesma API que a UI usa. Espera todas terminarem de carregar.
 */
async function openSites(
  glove: UnattachedGlove,
  count: number,
  url: (path: string, host?: string) => string,
): Promise<void> {
  const addresses = Array.from({ length: count }, (_, index) =>
    url('/artigo', `site${index}.test`),
  );
  await glove.evaluateInUi(async (all) => {
    const { glove: api } = globalThis as unknown as { glove: GloveAPI };
    const [first, ...rest] = all;
    if (first !== undefined) await api.tabs.navigate(first);
    for (const address of rest) await api.tabs.open(address);
  }, addresses);
  await expect
    .poll(() => glove.evaluateInUi(() => document.querySelectorAll('.tab').length))
    .toBe(count);
  await expect.poll(() => loadingPages(glove), { timeout: 60_000 }).toBe(0);
}

function loadingPages(glove: UnattachedGlove): Promise<number> {
  return glove.evaluate(
    ({ webContents }) =>
      webContents
        .getAllWebContents()
        .filter((contents) => contents.getURL().startsWith('http') && contents.isLoading()).length,
  );
}

/** Conteúdos web com página carregada (a UI de cada janela não conta). */
function pageContents(glove: UnattachedGlove): Promise<number> {
  return glove.evaluate(
    ({ webContents }) =>
      webContents.getAllWebContents().filter((contents) => contents.getURL().startsWith('http'))
        .length,
  );
}

type RawMetric = {
  pid: number;
  type: string;
  workingSetKb: number;
  privateKb: number | undefined;
  cpuSeconds: number;
  idleWakeupsPerSecond: number;
};

async function readMetrics(glove: UnattachedGlove): Promise<ProcessSample[]> {
  const raw: RawMetric[] = await glove.evaluate(({ app: electronApp }) =>
    electronApp.getAppMetrics().map(({ pid, type, memory, cpu }) => ({
      pid,
      type,
      workingSetKb: memory.workingSetSize,
      privateKb: memory.privateBytes,
      cpuSeconds: cpu.cumulativeCPUUsage ?? 0,
      idleWakeupsPerSecond: cpu.idleWakeupsPerSecond,
    })),
  );
  return raw.map(({ pid, type, workingSetKb, privateKb, cpuSeconds, idleWakeupsPerSecond }) => ({
    pid,
    type,
    memoryKb: proportionalKb(pid) ?? privateKb ?? workingSetKb,
    cpuSeconds,
    idleWakeupsPerSecond,
  }));
}

/** PSS do processo no Linux, lida de `/proc`; `null` onde não existe. */
function proportionalKb(pid: number): number | null {
  if (process.platform !== 'linux') return null;
  try {
    const rollup = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8');
    const match = /^Pss:\s+(\d+) kB$/m.exec(rollup);
    return match ? Number(match[1]) : null;
  } catch {
    // O processo pode ter acabado entre a lista do Electron e esta leitura.
    return null;
  }
}

function memorySource(): string {
  if (process.platform === 'linux') return 'pss';
  return process.platform === 'win32' ? 'private' : 'working-set';
}

/** Mediana de algumas leituras, um segundo entre elas. */
async function sampleMemory(glove: UnattachedGlove): Promise<Measurement> {
  const samples: Measurement[] = [];
  for (let index = 0; index < MEMORY_SAMPLES; index += 1) {
    if (index > 0) await wait(1_000);
    samples.push(measure(await readMetrics(glove)));
  }
  // A leitura mediana inteira (número ímpar de leituras): a divisão por tipo soma o total.
  const middle = samples.sort((a, b) => a.memoryMb - b.memoryMb)[Math.floor(samples.length / 2)];
  if (!middle) throw new Error('Nenhuma leitura de memória.');
  return middle;
}

/**
 * Uma leitura abre a janela e outra, `IDLE_CPU_WINDOW_MS` depois e sem ninguém mexer, fecha:
 * a CPU vem dos segundos acumulados e os despertares são a média desde a leitura anterior.
 */
async function sampleIdle(glove: UnattachedGlove) {
  const before = await readMetrics(glove);
  await wait(IDLE_CPU_WINDOW_MS);
  return measureIdle(before, await readMetrics(glove), IDLE_CPU_WINDOW_MS);
}

function settle(): Promise<void> {
  return wait(SETTLE_MS);
}

function wait(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

function electronVersion(): string {
  const manifest = JSON.parse(
    readFileSync(join(REPOSITORY_ROOT, 'node_modules/electron/package.json'), 'utf8'),
  ) as { version: string };
  return manifest.version;
}

/**
 * Com `GLOVE_BENCHMARK_BASELINE=<arquivo.json>`, falha se algum cenário piorou mais de 10%
 * (RNF-PERF-01). A linha de base precisa ser da mesma máquina: números de máquinas diferentes
 * não se comparam.
 */
function compareWithBaseline(report: BenchmarkReport): void {
  const path = process.env.GLOVE_BENCHMARK_BASELINE;
  if (!path) return;
  const baseline = JSON.parse(readFileSync(path, 'utf8')) as BenchmarkReport;
  const regressions = findRegressions(baseline, report);
  if (regressions.length === 0) return;
  const lines = regressions.map(
    ({ id, baseline: before, current, change }) =>
      `${id}: ${before} → ${current} (+${Math.round(change * 100)}%)`,
  );
  throw new Error(`Regressão de recursos acima de 10%:\n${lines.join('\n')}`);
}
