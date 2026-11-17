import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { generate } from 'selfsigned';
import { expect, navigate, test } from './glove-app';

// FEAT-005 (RF-PRV-03, ADR-0011). O bloqueio vem de uma opção do Chromium, não de código do
// Glove. Este teste é o alarme: se uma atualização do Electron mudar o comportamento, ele falha.
//
// Um "rastreador" grava um cookie quando visitado diretamente. Depois outro site o embute como
// imagem, iframe e fetch. O servidor anota os cookies que recebeu em cada rota.
// `SameSite=None` exige `Secure`, por isso o servidor é HTTPS com certificado de teste.

type CookieServer = { server: Server; received: Map<string, string>; port: number };

async function startCookieServer(): Promise<CookieServer> {
  const certificate = await generate([{ name: 'commonName', value: 'glove-e2e' }], {
    keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: '*.test' }] }],
  });
  const received = new Map<string, string>();
  const cookie = (name: string) => `${name}=1; SameSite=None; Secure; Path=/; Max-Age=3600`;
  const server = createServer(
    { key: certificate.private, cert: certificate.cert },
    (request, response) => {
      const { pathname } = new URL(request.url ?? '/', 'https://glove.test');
      const { port } = server.address() as AddressInfo;
      const tracker = `https://tracker.test:${port}`;
      received.set(pathname, request.headers.cookie ?? '');
      response.setHeader('content-type', 'text/html; charset=utf-8');
      const pages: Record<string, () => string> = {
        '/set': () => {
          response.setHeader('set-cookie', cookie('first_party'));
          return '<title>gravado</title>';
        },
        '/embed': () => `<title>embutido</title>
          <img src="${tracker}/pixel">
          <iframe src="${tracker}/frame"></iframe>
          <script>fetch('${tracker}/fetch', { credentials: 'include', mode: 'no-cors' })</script>`,
        '/pixel': () => {
          response.setHeader('set-cookie', cookie('via_image'));
          return '';
        },
        '/frame': () => {
          response.setHeader('set-cookie', cookie('via_frame'));
          return '<script>document.cookie = "via_script=1; SameSite=None; Secure; Path=/"</script>';
        },
        '/fetch': () => '',
        '/read': () => '<title>lido</title>',
      };
      response.end(pages[pathname]?.() ?? '');
    },
  );
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return { server, received, port: (server.address() as AddressInfo).port };
}

test.use({
  // O certificado é de teste. Sem proxy, `*.test` resolve para o servidor local mesmo em
  // ambientes que roteiam HTTPS por um proxy.
  launchArgs: ['--ignore-certificate-errors', '--no-proxy-server'],
});

test('cookies de terceiros não são enviados nem gravados; os de primeira parte, sim', async ({
  glove: { ui },
}) => {
  const { server, received, port } = await startCookieServer();
  const visit = async (host: string, path: string, title: string) => {
    await navigate(ui, `https://${host}:${port}${path}`);
    await expect(ui.getByRole('tab', { name: title })).toBeVisible();
  };

  try {
    await visit('tracker.test', '/set', 'gravado');
    await visit('site.test', '/embed', 'embutido');
    // As três requisições ao rastreador chegaram, e nenhuma levou o cookie dele.
    await expect
      .poll(() => [...received.keys()].sort())
      .toEqual(expect.arrayContaining(['/fetch', '/frame', '/pixel']));
    expect(received.get('/pixel')).toBe('');
    expect(received.get('/frame')).toBe('');
    expect(received.get('/fetch')).toBe('');

    // De volta ao rastreador como primeira parte: só o cookie de primeira parte existe.
    await visit('tracker.test', '/read', 'lido');
    expect(received.get('/read')).toBe('first_party=1');
  } finally {
    // O Chromium mantém conexões abertas (keep-alive); sem derrubá-las, `close` nunca termina.
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
});
