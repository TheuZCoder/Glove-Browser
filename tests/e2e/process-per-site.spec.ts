import type { ElectronApplication } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, openPrivateWindow, test } from './glove-app';

// FEAT-064: abas do mesmo site dividem um processo; sites e sessões diferentes, nunca.

test.use({
  pages: { '/': '<title>Inicio</title>', '/a': '<title>A</title>', '/b': '<title>B</title>' },
});

/** PID do processo de cada página aberta, pelo endereço sem a porta. */
function pagePids(app: ElectronApplication): Promise<Record<string, number>> {
  return app.evaluate(({ webContents }) =>
    Object.fromEntries(
      webContents
        .getAllWebContents()
        .filter((contents) => contents.getURL().startsWith('http'))
        .map((contents) => [
          `${contents.session.isPersistent() ? 'normal' : 'privada'} ${contents.getURL().replace(/:\d+/, '')}`,
          contents.getOSProcessId(),
        ]),
    ),
  );
}

test('CA-01..03: mesmo site junto; outro site e janela privada separados', async ({
  glove: { app, ui },
  server,
}) => {
  const urls = [
    server.url('/a', 'site.test'),
    server.url('/b', 'site.test'),
    server.url('/a', 'outro.test'),
  ];
  await ui.evaluate(async (all) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const [first, ...rest] = all;
    if (first !== undefined) await glove.tabs.navigate(first);
    for (const address of rest) await glove.tabs.open(address);
  }, urls);
  const privateUi = await openPrivateWindow(app, ui);
  await privateUi.evaluate(
    async (address) => {
      const { glove } = globalThis as unknown as { glove: GloveAPI };
      await glove.tabs.navigate(address);
    },
    server.url('/a', 'site.test'),
  );

  await expect.poll(async () => Object.keys(await pagePids(app)).length).toBe(4);
  const pids = await pagePids(app);
  const sameSite = pids['normal http://site.test/a'];
  expect(sameSite).toBeGreaterThan(0);
  expect(pids['normal http://site.test/b']).toBe(sameSite);
  expect(pids['normal http://outro.test/a']).not.toBe(sameSite);
  expect(pids['privada http://site.test/a']).not.toBe(sameSite);
});
