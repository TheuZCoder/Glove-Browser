import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição das páginas internas com a janela escondida (FEAT-129, rotina de RAM e CPU de
// 2026-12-04): 10 abas, o gerenciador de tarefas aberto (lê os números a cada 2 s) e a janela
// some (como minimizar ou bloquear a tela). Conta, num minuto parado, a CPU do processo principal
// e da interface. Resultados em `docs/benchmarks/README.md`. Fora da suíte de sempre; rode com
// `GLOVE_MEASURE=hidden-panels`:
//
//   npm run build && GLOVE_MEASURE=hidden-panels xvfb-run -a npx playwright test -c playwright.benchmark.config.ts hidden-panels

const TABS = 10;
const SETTLE_MS = 5_000;
const WINDOW_MS = 60_000;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-hidden-'));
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
test.use({ pages: { '/': '<title>Inicio</title>', '/artigo': '<title>Artigo</title><p>texto' } });
test.skip(
  process.env.GLOVE_MEASURE !== 'hidden-panels',
  'medição: rode com GLOVE_MEASURE=hidden-panels',
);
test.setTimeout(180_000);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Segundos de CPU acumulados do processo principal e do processo da interface. */
type Cpu = { main: number; ui: number };
function cpuSeconds(glove: UnattachedGlove): Promise<Cpu> {
  return glove.evaluate(({ app, webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().startsWith('glove://ui/'));
    const uiPid = ui?.getOSProcessId();
    const metrics = app.getAppMetrics();
    return {
      main: metrics.find(({ type }) => type === 'Browser')?.cpu.cumulativeCPUUsage ?? 0,
      ui: metrics.find(({ pid }) => pid === uiPid)?.cpu.cumulativeCPUUsage ?? 0,
    };
  });
}

test('gerenciador de tarefas aberto com a janela escondida', async ({ bench, server }) => {
  await bench.evaluateInUi(
    async (all) => {
      const { glove } = globalThis as unknown as { glove: GloveAPI };
      const [first, ...rest] = all;
      if (first !== undefined) await glove.tabs.navigate(first);
      for (const address of rest) await glove.tabs.open(address);
    },
    Array.from({ length: TABS }, (_, i) => server.url('/artigo', `site${i}.test`)),
  );
  await expect
    .poll(() => bench.evaluateInUi(() => document.querySelectorAll('.tab').length))
    .toBe(TABS);
  // O mesmo aviso que o principal manda no Shift+Esc.
  await bench.evaluate(({ webContents }) => {
    webContents
      .getAllWebContents()
      .find((c) => c.getURL().startsWith('glove://ui/'))
      ?.send('browser:open-task-manager');
  });
  await expect
    .poll(() => bench.evaluateInUi(() => document.querySelector('.task-table') !== null))
    .toBe(true);
  await wait(SETTLE_MS);
  await bench.evaluate(({ BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.hide();
  });
  await wait(SETTLE_MS);
  // A interface precisa ver a janela escondida; senão a medição não vale.
  await expect.poll(() => bench.evaluateInUi(() => document.visibilityState)).toBe('hidden');
  const before = await cpuSeconds(bench);
  await wait(WINDOW_MS);
  const after = await cpuSeconds(bench);
  console.warn(
    JSON.stringify({
      mainCpuMs: Math.round((after.main - before.main) * 1000),
      uiCpuMs: Math.round((after.ui - before.ui) * 1000),
    }),
  );
});
