import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, test as base } from '../e2e/glove-app';
import { UnattachedGlove } from './unattached-glove';

// Medição do Glove com a janela escondida (FEAT-126, rotina de RAM e CPU de 2026-11-30): 10
// abas abertas, a janela some (como minimizar ou bloquear a tela) e as abas congelam (FEAT-103).
// Conta, num minuto parado, a CPU do processo principal e quantas vezes as threads dele
// acordaram (trocas de contexto voluntárias, lidas de `/proc`; só Linux). É o que ainda roda
// sozinho com ninguém olhando. Resultados em `docs/benchmarks/README.md`. Fora da suíte de
// sempre; rode com `GLOVE_MEASURE=hidden`:
//
//   npm run build && GLOVE_MEASURE=hidden xvfb-run -a npx playwright test -c playwright.benchmark.config.ts hidden-window

const TABS = 10;
const SETTLE_MS = 10_000;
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
test.skip(process.env.GLOVE_MEASURE !== 'hidden', 'medição: rode com GLOVE_MEASURE=hidden');
test.setTimeout(180_000);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Quantas vezes as threads do processo dormiram e acordaram, desde que ele abriu. */
function wakeups(pid: number): number {
  let total = 0;
  for (const thread of readdirSync(`/proc/${pid}/task`)) {
    try {
      const status = readFileSync(`/proc/${pid}/task/${thread}/status`, 'utf8');
      total += Number(/^voluntary_ctxt_switches:\s+(\d+)$/m.exec(status)?.[1] ?? 0);
    } catch {
      // A thread terminou entre a listagem e a leitura.
    }
  }
  return total;
}

/** Segundos de CPU acumulados do processo principal. */
function mainCpuSeconds(glove: UnattachedGlove): Promise<number> {
  return glove.evaluate(
    ({ app }) =>
      app.getAppMetrics().find(({ type }) => type === 'Browser')?.cpu.cumulativeCPUUsage ?? 0,
  );
}

async function openTabs(bench: UnattachedGlove, addresses: readonly string[]): Promise<void> {
  await bench.evaluateInUi(async (all) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const [first, ...rest] = all;
    if (first !== undefined) await glove.tabs.navigate(first);
    for (const address of rest) await glove.tabs.open(address);
  }, addresses);
  await expect
    .poll(() => bench.evaluateInUi(() => document.querySelectorAll('.tab').length))
    .toBe(addresses.length);
}

/** Abre o gerenciador de tarefas (FEAT-031) com Shift+Esc, como tecla de verdade. */
async function openTaskManager(bench: UnattachedGlove): Promise<void> {
  await bench.evaluate(({ webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().startsWith('glove://ui/'));
    if (!ui) throw new Error('UI não encontrada.');
    ui.focus();
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape', modifiers: ['shift'] });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape', modifiers: ['shift'] });
  });
  await expect
    .poll(() => bench.evaluateInUi(() => document.querySelectorAll('.task-table tbody tr').length))
    .toBeGreaterThan(0);
}

/** Esconde a janela e mede um minuto parado do processo principal. */
async function measureHidden(bench: UnattachedGlove, label: string): Promise<void> {
  await wait(SETTLE_MS);
  await bench.evaluate(({ BrowserWindow }) => {
    for (const window of BrowserWindow.getAllWindows()) window.hide();
  });
  await wait(SETTLE_MS);
  const cpuBefore = await mainCpuSeconds(bench);
  const wakeupsBefore = wakeups(bench.pid);
  await wait(WINDOW_MS);
  const mainWakeupsPerMinute = wakeups(bench.pid) - wakeupsBefore;
  const mainCpuMs = Math.round(((await mainCpuSeconds(bench)) - cpuBefore) * 1000);
  console.warn(JSON.stringify({ [label]: { mainCpuMs, mainWakeupsPerMinute } }));
}

const articles = (server: { url: (path: string, host?: string) => string }) =>
  Array.from({ length: TABS }, (_, index) => server.url('/artigo', `site${index}.test`));

test('10 abas com a janela escondida: processo principal em 1 min', async ({ bench, server }) => {
  await openTabs(bench, articles(server));
  await measureHidden(bench, 'hidden');
});

// FEAT-128: uma página interna que se atualiza sozinha (aqui o gerenciador de tarefas, a cada
// 2 s) fica aberta e a janela some.
test('gerenciador de tarefas aberto com a janela escondida: principal em 1 min', async ({
  bench,
  server,
}) => {
  await openTabs(bench, articles(server));
  await openTaskManager(bench);
  await measureHidden(bench, 'hiddenTaskManager');
});
