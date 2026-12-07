import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição da FEAT-139 (rotina de RAM e CPU, 2026-12-07): a nova guia parada, com o foco na
// busca, como o Glove abre. Conta a CPU do processo principal, da interface e da GPU, e quantas
// vezes por segundo a interface acorda. Resultados em `docs/benchmarks/README.md`. Fora da suíte
// de sempre; rode com `GLOVE_MEASURE=caret`:
//
//   npm run build && GLOVE_MEASURE=caret xvfb-run -a npx playwright test -c playwright.benchmark.config.ts blinking-caret

const SETTLE_MS = 5_000;
const WINDOW_MS = 60_000;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-caret-'));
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

test.skip(process.env.GLOVE_MEASURE !== 'caret', 'medição: rode com GLOVE_MEASURE=caret');
test.setTimeout(120_000);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Sample = { main: number; ui: number; gpu: number; uiWakeups: number };

function sample(glove: UnattachedGlove): Promise<Sample> {
  return glove.evaluate(({ app, webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().startsWith('glove://ui/'));
    const uiPid = ui?.getOSProcessId();
    const metrics = app.getAppMetrics();
    const find = (match: (metric: (typeof metrics)[number]) => boolean) => metrics.find(match);
    const usage = (match: (metric: (typeof metrics)[number]) => boolean) =>
      find(match)?.cpu.cumulativeCPUUsage ?? 0;
    return {
      main: usage(({ type }) => type === 'Browser'),
      ui: usage(({ pid }) => pid === uiPid),
      gpu: usage(({ type }) => type === 'GPU'),
      uiWakeups: find(({ pid }) => pid === uiPid)?.cpu.idleWakeupsPerSecond ?? 0,
    };
  });
}

test('nova guia parada com o foco na busca: CPU em 60 s', async ({ bench }) => {
  await wait(SETTLE_MS);
  const before = await sample(bench);
  await wait(WINDOW_MS);
  const after = await sample(bench);
  const ms = (key: 'main' | 'ui' | 'gpu') => Math.round((after[key] - before[key]) * 1000);
  console.warn(
    JSON.stringify({
      mainCpuMs: ms('main'),
      uiCpuMs: ms('ui'),
      gpuCpuMs: ms('gpu'),
      uiWakeupsPerSecond: after.uiWakeups,
    }),
  );
});
