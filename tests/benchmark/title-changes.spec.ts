import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição da FEAT-133 (rotina de RAM e CPU, 2026-12-05): uma página que troca o próprio título
// sem parar, como um chat que pisca "(1) Nova mensagem", um cronômetro ou um letreiro no título.
// Conta, num intervalo parado, a CPU do processo principal e a da interface. Resultados em
// `docs/benchmarks/README.md`. Fora da suíte de sempre; rode com `GLOVE_MEASURE=titles`:
//
//   npm run build && GLOVE_MEASURE=titles xvfb-run -a npx playwright test -c playwright.benchmark.config.ts title-changes

/** Trocas de título por segundo. */
const CHANGES_PER_SECOND = 10;
const SETTLE_MS = 3_000;
const WINDOW_MS = 20_000;

const TICKER = `<!doctype html><title>Placar</title><p>placar ao vivo</p><script>
let tick = 0;
setInterval(() => { tick += 1; document.title = 'Placar ' + tick; },
  ${String(1000 / CHANGES_PER_SECOND)});
</script>`;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-titles-'));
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

test.use({ pages: { '/': '<title>Inicio</title>', '/placar': TICKER } });
test.skip(process.env.GLOVE_MEASURE !== 'titles', 'medição: rode com GLOVE_MEASURE=titles');
test.setTimeout(120_000);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Cpu = { main: number; ui: number };

/** Segundos de CPU acumulados do processo principal e do processo da interface. */
function cpu(glove: UnattachedGlove): Promise<Cpu> {
  return glove.evaluate(({ app, webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().startsWith('glove://ui/'));
    const uiPid = ui?.getOSProcessId();
    const metrics = app.getAppMetrics();
    const usage = (match: (metric: (typeof metrics)[number]) => boolean) =>
      metrics.find(match)?.cpu.cumulativeCPUUsage ?? 0;
    return { main: usage(({ type }) => type === 'Browser'), ui: usage(({ pid }) => pid === uiPid) };
  });
}

test('página que troca o título 10 vezes por segundo: CPU em 20 s', async ({ bench, server }) => {
  await bench.evaluateInUi(
    async (url) => {
      const { glove } = globalThis as unknown as { glove: GloveAPI };
      await glove.tabs.navigate(url);
    },
    server.url('/placar', 'site.test'),
  );
  await wait(SETTLE_MS);
  const before = await cpu(bench);
  await wait(WINDOW_MS);
  const after = await cpu(bench);
  console.warn(
    JSON.stringify({
      mainCpuMs: Math.round((after.main - before.main) * 1000),
      uiCpuMs: Math.round((after.ui - before.ui) * 1000),
    }),
  );
});
