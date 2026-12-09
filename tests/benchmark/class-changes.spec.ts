import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição da FEAT-145 (rotina de RAM e CPU, 2026-12-09): uma página grande (como um portal de
// notícias ou um feed) que troca classes sem parar, como os sites fazem ao rolar (`body.scrolled`)
// e como um player de vídeo faz ao esconder os controles. Conta, num intervalo parado, a CPU do
// processo da página. Resultados em `docs/benchmarks/README.md`. Fora da suíte de sempre; rode com
// `GLOVE_MEASURE=classes`:
//
//   npm run build && GLOVE_MEASURE=classes xvfb-run -a npx playwright test -c playwright.benchmark.config.ts class-changes

/** Cartões do feed; cada um tem 10 elementos com classe, e o player tem mais 800. */
const CARDS = 500;
const PLAYER_ITEMS = 800;
const SETTLE_MS = 3_000;
const WINDOW_MS = 20_000;

// `GLOVE_TOGGLES=0` mede a mesma página parada, para separar o custo das trocas.
const TOGGLES = process.env.GLOVE_TOGGLES !== '0';

const FEED = `<!doctype html><title>Portal</title>
<div id="player" class="player"></div><main id="feed"></main><script>
const card = (i) => '<article class="card card-' + (i % 7) + '"><a class="card-link" href="/n/' + i
  + '"><img class="card-img" alt=""><h2 class="card-title">Notícia ' + i + '</h2></a>'
  + '<p class="card-text">Texto</p><footer class="card-meta"><span class="author">A</span>'
  + '<time class="date">hoje</time><button class="share">c</button></footer></article>';
document.getElementById('feed').innerHTML = Array.from({ length: ${String(CARDS)} }, (_, i) => card(i)).join('');
document.getElementById('player').innerHTML = Array.from({ length: ${String(PLAYER_ITEMS)} },
  (_, i) => '<span class="ctl ctl-' + (i % 9) + '"></span>').join('');
if (${String(TOGGLES)}) {
  // O cabeçalho que muda ao rolar: 2 vezes por segundo na raiz da página.
  setInterval(() => document.body.classList.toggle('scrolled'), 500);
  // Os controles do player que somem e voltam: 5 vezes por segundo.
  setInterval(() => document.getElementById('player').classList.toggle('autohide'), 200);
}
</script>`;

const test = base.extend<{ bench: UnattachedGlove }>({
  bench: async ({ launchArgs }, use) => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'glove-classes-'));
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

test.use({ pages: { '/': '<title>Inicio</title>', '/portal': FEED } });
test.skip(process.env.GLOVE_MEASURE !== 'classes', 'medição: rode com GLOVE_MEASURE=classes');
test.setTimeout(120_000);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Segundos de CPU acumulados do processo da página e do principal. */
function cpu(glove: UnattachedGlove, host: string): Promise<{ page: number; main: number }> {
  return glove.evaluate(({ app, webContents }, site) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().includes(site));
    const pid = page?.getOSProcessId();
    const metrics = app.getAppMetrics();
    return {
      page: metrics.find((metric) => metric.pid === pid)?.cpu.cumulativeCPUUsage ?? 0,
      main: metrics.find(({ type }) => type === 'Browser')?.cpu.cumulativeCPUUsage ?? 0,
    };
  }, host);
}

test('página grande que troca classes: CPU da página em 20 s', async ({ bench, server }) => {
  await bench.evaluateInUi(
    async (url) => {
      const { glove } = globalThis as unknown as { glove: GloveAPI };
      await glove.tabs.navigate(url);
    },
    server.url('/portal', 'portal.test'),
  );
  await wait(SETTLE_MS);
  const before = await cpu(bench, 'portal.test');
  await wait(WINDOW_MS);
  const after = await cpu(bench, 'portal.test');
  console.warn(
    JSON.stringify({
      toggles: TOGGLES,
      pageCpuMs: Math.round((after.page - before.page) * 1000),
      mainCpuMs: Math.round((after.main - before.main) * 1000),
    }),
  );
});
