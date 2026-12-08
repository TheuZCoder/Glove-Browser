import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição da FEAT-142 (rotina de RAM e CPU, 2026-12-08): uma página que troca o próprio ícone
// sem parar, como um contador de mensagens, um cronômetro ou um ícone animado (desenhado num canvas).
// Conta, num intervalo parado, a CPU do processo principal e a da interface. Resultados em
// `docs/benchmarks/README.md`. Fora da suíte de sempre; rode com `GLOVE_MEASURE=favicons`:
//
//   npm run build && GLOVE_MEASURE=favicons xvfb-run -a npx playwright test -c playwright.benchmark.config.ts favicon-changes

/** Trocas de ícone por segundo. */
const CHANGES_PER_SECOND = 10;
const SETTLE_MS = 3_000;
const WINDOW_MS = 20_000;

// Cada quadro é um SVG diferente, como o `canvas.toDataURL()` de um ícone animado.
const TICKER = `<!doctype html><title>Contador</title><link rel="icon" id="icone"><p>contador</p><script>
const icon = document.getElementById('icone');
let tick = 0;
setInterval(() => {
  tick += 1;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="'
    + (2 + (tick % 6)) + '" fill="red"/></svg>';
  icon.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
}, ${String(1000 / CHANGES_PER_SECOND)});
</script>`;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-favicons-'));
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

test.use({ pages: { '/': '<title>Inicio</title>', '/contador': TICKER } });
test.skip(process.env.GLOVE_MEASURE !== 'favicons', 'medição: rode com GLOVE_MEASURE=favicons');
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

test('página que troca o ícone 10 vezes por segundo: CPU em 20 s', async ({ bench, server }) => {
  await bench.evaluateInUi(
    async (url) => {
      const { glove } = globalThis as unknown as { glove: GloveAPI };
      await glove.tabs.navigate(url);
    },
    server.url('/contador', 'site.test'),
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
