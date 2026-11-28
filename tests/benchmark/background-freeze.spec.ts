import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, test as base } from '../e2e/glove-app';
import { measure, measureIdle, type ProcessSample } from './benchmark-report';
import { UnattachedGlove } from './unattached-glove';

// Medição do congelamento das abas de fundo (FEAT-095): o mesmo Glove com 10 abas ocupadas,
// primeiro sem congelar (o prazo do perfil Equilibrado, 5 min, não vence no teste) e depois
// congelando as de fundo em 1 s. Fora da suíte de sempre; rode com `GLOVE_MEASURE=freeze`:
//
//   npm run build && GLOVE_MEASURE=freeze xvfb-run -a npx playwright test -c playwright.benchmark.config.ts background-freeze
//
// A página imita um site com anúncios e métricas: um temporizador e um worker, cada um com um
// pouco de trabalho 10 vezes por segundo. O Chromium já freia temporizadores de abas de fundo;
// o worker ele não freia. Sob o Playwright as abas de fundo nem são freadas: por isso o Glove
// roda solto aqui (`UnattachedGlove`), e o E2E só confere que a aba congelada volta e sai.

const BUSY_PAGE = `<!doctype html><title>Site ocupado</title><p>texto</p><script>
const spin = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
setInterval(() => spin(2), 100);
const worker = new Worker(URL.createObjectURL(new Blob([
  'const spin = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };' +
  'setInterval(() => spin(2), 100);'
], { type: 'text/javascript' })));
</script>`;

const TABS = 10;
const BACKGROUND_MS = 15_000;
const WINDOW_MS = 10_000;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-freeze-'));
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

test.use({ pages: { '/': '<title>Inicio</title>', '/ocupado': BUSY_PAGE } });
test.skip(process.env.GLOVE_MEASURE !== 'freeze', 'medição: rode com GLOVE_MEASURE=freeze');
test.setTimeout(180_000);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function samples(glove: UnattachedGlove): Promise<ProcessSample[]> {
  const raw = await glove.evaluate(({ app }) =>
    app.getAppMetrics().map(({ pid, type, cpu, memory }) => ({
      pid,
      type,
      cpuSeconds: cpu.cumulativeCPUUsage ?? 0,
      idleWakeupsPerSecond: cpu.idleWakeupsPerSecond,
      memoryKb: memory.privateBytes ?? memory.workingSetSize,
    })),
  );
  return raw.map((sample) => {
    try {
      const pss = /^Pss:\s+(\d+) kB$/m.exec(
        readFileSync(`/proc/${sample.pid}/smaps_rollup`, 'utf8'),
      );
      return pss ? { ...sample, memoryKb: Number(pss[1]) } : sample;
    } catch {
      return sample;
    }
  });
}

async function idle(glove: UnattachedGlove) {
  const before = await samples(glove);
  await wait(WINDOW_MS);
  const after = await samples(glove);
  return { ...measureIdle(before, after, WINDOW_MS), memoryMb: measure(after).memoryMb };
}

async function busyTabs(bench: UnattachedGlove, addresses: readonly string[]) {
  await bench.evaluateInUi(async (all) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const [first, ...rest] = all;
    if (first !== undefined) await glove.tabs.navigate(first);
    for (const address of rest) await glove.tabs.open(address);
  }, addresses);
  await expect
    .poll(() => bench.evaluateInUi(() => document.querySelectorAll('.tab').length))
    .toBe(addresses.length);
  await wait(BACKGROUND_MS);
  return idle(bench);
}

const addresses = (server: { url(path: string, host?: string): string }) =>
  Array.from({ length: TABS }, (_, index) => server.url('/ocupado', `site${index}.test`));

test('sem congelar: 10 abas ocupadas, 9 de fundo', async ({ bench, server }) => {
  console.warn(JSON.stringify({ running: await busyTabs(bench, addresses(server)) }));
});

test.describe('congelando as de fundo em 1 s', () => {
  test.use({ launchArgs: ['--glove-test-freeze-after-ms=1000'] });
  test('10 abas ocupadas, 9 de fundo congeladas', async ({ bench, server }) => {
    console.warn(JSON.stringify({ frozen: await busyTabs(bench, addresses(server)) }));
  });
});
