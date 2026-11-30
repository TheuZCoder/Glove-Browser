import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-122 (RF-RES-22). A placa de verdade não existe no Xvfb: o teste diz ao Glove que AV1 vai
// para o processador. Cada site num processo novo, que nasce com os argumentos do momento.
test.use({
  launchArgs: ['--glove-test-cpu-codecs=av01'],
  pages: { '/video': '<title>Video</title><body>video</body>' },
});

const AV1 = 'video/mp4; codecs="av01.0.08M.08"';
const H264 = 'video/mp4; codecs="avc1.640028"';

type Answers = { mse: boolean[]; canPlay: string[]; decoding: boolean[] };

const settingsPage = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });

/** O que a página (e um quadro dela) ouve ao perguntar por AV1 e por H.264. */
function answers(app: ElectronApplication, host: string): Promise<Answers | null> {
  return app.evaluate(
    async ({ webContents }, { host, types }) => {
      const page = webContents.getAllWebContents().find((c) => c.getURL().includes(host));
      if (!page) return null;
      return (await page.executeJavaScript(`(async () => {
        const types = ${JSON.stringify(types)};
        const decoding = await Promise.all(types.map((contentType) =>
          navigator.mediaCapabilities.decodingInfo({ type: 'media-source', video: {
            contentType, width: 1920, height: 1080, bitrate: 4000000, framerate: 30 } })));
        return {
          mse: types.map((type) => MediaSource.isTypeSupported(type)),
          canPlay: types.map((type) => document.createElement('video').canPlayType(type)),
          decoding: decoding.map((info) => info.supported),
        };
      })()`)) as Answers;
    },
    { host, types: [AV1, H264] },
  );
}

test('CA-01/CA-02: o AV1 do processador "não toca"; o H.264 continua', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/video', 'one.test'));
  await expect(ui.getByRole('tab', { name: 'Video' })).toBeVisible();
  await expect
    .poll(() => answers(app, 'one.test'))
    .toEqual({
      mse: [false, true],
      canPlay: ['', 'probably'],
      decoding: [false, true],
    });
});

test('CA-03: no perfil Desempenho, nada muda', async ({ glove: { app, ui }, server }) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const radio = settingsPage(ui).getByRole('radio', { name: /Desempenho/ });
  await radio.click();
  await expect(radio).toBeChecked();
  await settingsPage(ui).getByRole('button', { name: 'Fechar configurações' }).click();
  await navigate(ui, server.url('/video', 'two.test'));
  await expect(ui.getByRole('tab', { name: 'Video' })).toBeVisible();
  await expect
    .poll(() => answers(app, 'two.test'))
    .toMatchObject({
      mse: [true, true],
      decoding: [true, true],
    });
});
