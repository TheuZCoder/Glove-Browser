import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição da FEAT-128 (rotina de RAM e CPU, 2026-12-01): uma página com um quadro de outro site
// que troca o próprio endereço sem recarregar (`history.replaceState`), como um carrossel, um
// anúncio que gira ou um widget incorporado. Conta, num intervalo parado, a CPU do processo
// principal e a da interface. Resultados em `docs/benchmarks/README.md`. Fora da suíte de
// sempre; rode com `GLOVE_MEASURE=frames`:
//
//   npm run build && GLOVE_MEASURE=frames xvfb-run -a npx playwright test -c playwright.benchmark.config.ts frame-navigation

/** Trocas de endereço por segundo dentro do quadro. */
const CHANGES_PER_SECOND = 20;
const SETTLE_MS = 3_000;
const WINDOW_MS = 20_000;

const WIDGET = `<!doctype html><title>Widget</title><script>
let slide = 0;
setInterval(() => { slide += 1; history.replaceState(null, '', '#slide-' + slide); },
  ${String(1000 / CHANGES_PER_SECOND)});
</script>`;

/** O artigo põe o widget de outro site (`widget.test`, mesma porta) num quadro. */
const ARTICLE = `<!doctype html><title>Artigo</title><p>texto</p><script>
const frame = document.createElement('iframe');
frame.src = location.protocol + '//widget.test:' + location.port + '/widget';
document.body.append(frame);
</script>`;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-frames-'));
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

test.use({ pages: { '/': '<title>Inicio</title>', '/artigo': ARTICLE, '/widget': WIDGET } });
test.skip(process.env.GLOVE_MEASURE !== 'frames', 'medição: rode com GLOVE_MEASURE=frames');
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

test('quadro que troca o endereço 20 vezes por segundo: CPU em 20 s', async ({ bench, server }) => {
  await bench.evaluateInUi(
    async (url) => {
      const { glove } = globalThis as unknown as { glove: GloveAPI };
      await glove.tabs.navigate(url);
    },
    server.url('/artigo', 'site.test'),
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
