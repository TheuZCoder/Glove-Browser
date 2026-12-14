import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from '@playwright/test';
import { launchGlove, navigate } from './glove-app';

const VIDEO = readFileSync('/tmp/spike/live.mp4');
const MSE = `<!doctype html><title>Live</title><video id="v" muted=false autoplay style="width:100%"></video><script>
const v = document.getElementById('v');
const ms = new MediaSource();
v.src = URL.createObjectURL(ms);
ms.addEventListener('sourceopen', async () => {
  const sb = ms.addSourceBuffer('video/mp4; codecs="avc1.42C028, mp4a.40.2"');
  const data = await (await fetch('/live.mp4')).arrayBuffer();
  sb.appendBuffer(data);
  sb.addEventListener('updateend', () => { v.play(); document.title = 'Live tocando'; }, { once: true });
});
</script>`;
const SRC = `<!doctype html><title>Live</title><video id="v" src="/live.mp4" autoplay style="width:100%"></video><script>
document.getElementById('v').addEventListener('playing', () => { document.title = 'Live tocando'; });
</script>`;

const MODE = process.env.SPIKE_MODE ?? 'mse';
const WINDOW_MS = 15_000;

test.setTimeout(240_000);
test('spike live no fundo', async () => {
  const server = createServer((req, res) => {
    if (req.url === '/live.mp4') {
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': VIDEO.length });
      res.end(VIDEO);
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(MODE === 'mse' ? MSE : SRC);
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  const dir = mkdtempSync(join(tmpdir(), 'spike-'));
  const { app, ui } = await launchGlove(dir, ['--autoplay-policy=no-user-gesture-required']);
  await navigate(ui, `http://127.0.0.1:${port}/`);
  await ui.getByRole('tab', { name: 'Live tocando' }).waitFor({ timeout: 60_000 });
  await ui.waitForTimeout(3000);

  const frames = () =>
    app.evaluate(async ({ webContents }) => {
      for (const c of webContents.getAllWebContents()) {
        if (!c.getURL().startsWith('http')) continue;
        return (await c.executeJavaScript(
          'JSON.stringify({f: document.getElementById("v").getVideoPlaybackQuality().totalVideoFrames, t: document.getElementById("v").currentTime, p: !document.getElementById("v").paused, vis: document.visibilityState})',
        )) as string;
      }
      return '{}';
    });
  const cpu = () =>
    app.evaluate(({ app: a }) =>
      a.getAppMetrics().map(({ type, cpu: c }) => ({ type, cpu: c.cumulativeCPUUsage ?? 0 })),
    );
  const sum = (m: { type: string; cpu: number }[]) => {
    const by: Record<string, number> = {};
    for (const { type, cpu: c } of m) by[type] = (by[type] ?? 0) + c;
    return by;
  };
  async function measure(label: string) {
    const f0 = JSON.parse(await frames());
    const c0 = sum(await cpu());
    await ui.waitForTimeout(WINDOW_MS);
    const f1 = JSON.parse(await frames());
    const c1 = sum(await cpu());
    const cpuMs: Record<string, number> = {};
    for (const k of Object.keys(c1)) cpuMs[k] = Math.round(((c1[k] ?? 0) - (c0[k] ?? 0)) * 1000);
    const total = Object.values(cpuMs).reduce((a, b) => a + b, 0);
    console.log(
      `SPIKE ${MODE} ${label}: frames/s=${((f1.f - f0.f) / (WINDOW_MS / 1000)).toFixed(1)} playing=${f1.p} vis=${f1.vis} cpu_ms_total=${total} ${JSON.stringify(cpuMs)}`,
    );
  }
  await measure('frente');
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await ui.waitForTimeout(2000);
  await measure('aba-de-fundo');
  await ui.getByRole('tab', { name: /Live/ }).click();
  await ui.waitForTimeout(2000);
  await measure('frente-2');
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.minimize();
  });
  await ui.waitForTimeout(2000);
  const minimized = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isMinimized());
  await measure(`janela-minimizada(${String(minimized)})`);
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.restore();
    BrowserWindow.getAllWindows()[0]?.hide();
  });
  await ui.waitForTimeout(2000);
  await measure('janela-escondida');
  await app.close();
  server.close();
});
