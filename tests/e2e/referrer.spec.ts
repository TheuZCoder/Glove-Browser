import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { generate } from 'selfsigned';
import { expect, navigate, test } from './glove-app';

// FEAT-043 (RF-PRV-13). A página pede o Referer completo (`unsafe-url`) e embute uma imagem do
// próprio site e outra de um site diferente. O servidor anota o Referer que chegou em cada rota.
// HTTPS com certificado de teste, para que `*.test` passe pelo HTTPS primeiro sem aviso.

let server: Server;
let port: number;
const referrers = new Map<string, string>();

test.use({ launchArgs: ['--ignore-certificate-errors', '--no-proxy-server'] });

test.beforeAll(async () => {
  const certificate = await generate([{ name: 'commonName', value: 'glove-e2e' }], {
    keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: '*.test' }] }],
  });
  server = createServer(
    { key: certificate.private, cert: certificate.cert },
    (request, response) => {
      const { pathname } = new URL(request.url ?? '/', 'https://glove.test');
      referrers.set(pathname, request.headers.referer ?? '');
      response.setHeader('content-type', 'text/html; charset=utf-8');
      if (pathname === '/artigo/longo') {
        response.end(`<meta name="referrer" content="unsafe-url"><title>Artigo</title>
        <img src="https://img.site.test:${String(port)}/mesmo-site.png">
        <img src="https://tracker.test:${String(port)}/outro-site.png">`);
        return;
      }
      response.end('');
    },
  );
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  port = (server.address() as AddressInfo).port;
});

test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

test('CA-01 e CA-02: outro site recebe só a origem; o mesmo site, o endereço completo', async ({
  glove: { ui },
}) => {
  const page = `https://site.test:${String(port)}/artigo/longo?id=42`;
  await navigate(ui, page);
  await expect(ui.getByRole('tab', { name: 'Artigo' })).toBeVisible();
  await expect
    .poll(() => referrers.get('/outro-site.png'))
    .toBe(`https://site.test:${String(port)}/`);
  await expect.poll(() => referrers.get('/mesmo-site.png')).toBe(page);
});
