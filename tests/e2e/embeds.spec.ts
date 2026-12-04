import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import type { ElectronApplication } from '@playwright/test';
import { generate } from 'selfsigned';
import { expect, navigate, test } from './glove-app';
import { clickInPage } from './page-input';

// FEAT-121 (RF-RES-21). `www.youtube.com` aponta para um servidor HTTPS de teste (o Chromium
// sobe o YouTube para HTTPS sozinho, pela lista HSTS). A página recebe a porta dele no endereço
// e põe o quadro no canto, com 400 x 300.
const SERVICE = 'www.youtube.com';

let service: Server;
let port: number;

test.use({
  launchArgs: [
    `--host-resolver-rules=MAP *.test 127.0.0.1, MAP ${SERVICE} 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`,
    '--ignore-certificate-errors',
    '--no-proxy-server',
  ],
  pages: {
    '/noticia': `<title>Noticia</title><body style="margin:0">
      <script>
        const frame = document.createElement('iframe');
        frame.src = 'https://${SERVICE}:' + location.hash.slice(1) + '/embed/abc';
        frame.width = 400;
        frame.height = 300;
        frame.style.border = '0';
        document.body.append(frame);
      </script></body>`,
  },
});

test.beforeAll(async () => {
  const certificate = await generate([{ name: 'commonName', value: 'glove-e2e' }], {
    keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: SERVICE }] }],
  });
  service = createServer(
    { key: certificate.private, cert: certificate.cert },
    (_request, response) => {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end('<title>Video</title><body>video</body>');
    },
  );
  await new Promise<void>((done) => service.listen(0, '127.0.0.1', done));
  port = (service.address() as AddressInfo).port;
});

test.afterAll(() => {
  service.close();
});

const article = (server: { url: (path: string, host?: string) => string }) =>
  server.url(`/noticia#${String(port)}`, 'news.test');

type FrameState = { iframes: number; frames: string[]; atCenter: string };

/** O que a página tem: quantos `iframe`s, os quadros carregados e o que está no meio do quadro. */
function frameState(app: ElectronApplication): Promise<FrameState | null> {
  return app.evaluate(async ({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().includes('/noticia'));
    if (!page) return null;
    const dom = (await page.executeJavaScript(
      `({ iframes: document.querySelectorAll('iframe').length,
          atCenter: document.elementFromPoint(200, 150)?.tagName ?? '' })`,
    )) as { iframes: number; atCenter: string };
    const frames = page.mainFrame.frames.map(
      (frame) => URL.parse(frame.url)?.pathname ?? frame.url,
    );
    return { ...dom, frames };
  });
}

test('CA-01/CA-02/CA-03: o vídeo incorporado espera o clique e carrega só ele', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, article(server));
  await expect(ui.getByRole('tab', { name: 'Noticia' })).toBeVisible();

  // No lugar do quadro, um retângulo do mesmo tamanho; nenhum quadro do serviço na página.
  await expect.poll(() => frameState(app)).toEqual({ iframes: 0, frames: [], atCenter: 'DIV' });

  await clickInPage(app, `/noticia#${String(port)}`, { x: 200, y: 150 });
  await expect
    .poll(() => frameState(app))
    .toEqual({ iframes: 1, frames: ['/embed/abc'], atCenter: 'IFRAME' });
});

test('CA-04: com a proteção desligada no site, o quadro carrega direto', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, article(server));
  await expect.poll(() => frameState(app)).toMatchObject({ iframes: 0 });

  await ui.getByTitle('Painel de privacidade').click();
  await ui.getByRole('switch', { name: 'Proteção neste site' }).click();
  await ui.keyboard.press('Escape');
  await expect
    .poll(() => frameState(app))
    .toEqual({
      iframes: 1,
      frames: ['/embed/abc'],
      atCenter: 'IFRAME',
    });
});
