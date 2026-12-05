import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição da rotina de RAM e CPU de 2026-12-04 (FEAT-131): 30 abas abertas e a da frente pede,
// sem parar, um rastreador que o bloqueador barra (como um site com anúncios que giram). Cada
// bloqueio muda o contador da aba, e o estado da janela vai à interface até 4 vezes por segundo.
// Conta, em 20 s, a CPU do processo principal e a da interface. Resultados em
// `docs/benchmarks/README.md`. Fora da suíte de sempre; rode com `GLOVE_MEASURE=blocked-burst`:
//
//   npm run build && GLOVE_MEASURE=blocked-burst xvfb-run -a npx playwright test -c playwright.benchmark.config.ts blocked-burst

const TABS = 30;
const REQUESTS_PER_SECOND = 20;
const SETTLE_MS = 5_000;
const WINDOW_MS = 20_000;

const TRACKING_PAGE = `<!doctype html><title>Anuncios</title><p>texto</p><script>
let n = 0;
setInterval(() => {
  n += 1;
  fetch('https://www.google-analytics.com/collect?v=1&n=' + n).catch(() => {});
}, ${String(1000 / REQUESTS_PER_SECOND)});
</script>`;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-burst-'));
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
  pages: {
    '/': '<title>Inicio</title>',
    '/artigo': '<title>Artigo</title><p>texto',
    '/anuncios': TRACKING_PAGE,
  },
});
test.skip(
  process.env.GLOVE_MEASURE !== 'blocked-burst',
  'medição: rode com GLOVE_MEASURE=blocked-burst',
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

/** Bloqueios contados na aba da frente, lidos do estado que a interface recebe. */
function activeBlocked(glove: UnattachedGlove): Promise<number> {
  return glove.evaluateInUi(async () => {
    const { glove: api } = globalThis as unknown as { glove: GloveAPI };
    const result = await api.browser.getState();
    if (!result.ok) return -1;
    const tab = result.value.tabs.find(({ id }) => id === result.value.activeTabId);
    return tab ? tab.blocked.ads + tab.blocked.trackers : -1;
  });
}

test('30 abas e a da frente pedindo rastreadores: CPU em 20 s', async ({ bench, server }) => {
  const addresses = Array.from({ length: TABS - 1 }, (_, i) =>
    server.url('/artigo', `site${i}.test`),
  );
  addresses.push(server.url('/anuncios', 'ads.test'));
  await bench.evaluateInUi(async (all) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const [first, ...rest] = all;
    if (first !== undefined) await glove.tabs.navigate(first);
    for (const address of rest) await glove.tabs.open(address);
  }, addresses);
  await expect
    .poll(() => bench.evaluateInUi(() => document.querySelectorAll('.tab').length))
    .toBe(TABS);
  await wait(SETTLE_MS);
  const blockedBefore = await activeBlocked(bench);
  const before = await cpuSeconds(bench);
  await wait(WINDOW_MS);
  const after = await cpuSeconds(bench);
  const blockedAfter = await activeBlocked(bench);
  console.warn(
    JSON.stringify({
      blocked: blockedAfter - blockedBefore,
      mainCpuMs: Math.round((after.main - before.main) * 1000),
      uiCpuMs: Math.round((after.ui - before.ui) * 1000),
    }),
  );
});
