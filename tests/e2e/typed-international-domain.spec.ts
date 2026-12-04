import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { generate } from 'selfsigned';
import { expect, navigate, test } from './glove-app';

// FEAT-100, 4º incremento (CA-09). Digitado sem `https://`, o nome internacional abre o site em
// HTTPS em vez de virar busca. O servidor de teste fala HTTPS com certificado de teste, porque
// endereço sem esquema vai direto para HTTPS; `*.test` aponta para ele.
const PUNYCODE_HOST = 'xn--mnchen-3ya.test'; // münchen.test

let server: Server;
let port: number;

test.use({
  launchArgs: [
    '--host-resolver-rules=MAP *.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--ignore-certificate-errors',
    '--no-proxy-server',
  ],
});

test.beforeAll(async () => {
  const certificate = await generate([{ name: 'commonName', value: 'glove-e2e' }], {
    keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: PUNYCODE_HOST }] }],
  });
  server = createServer(
    { key: certificate.private, cert: certificate.cert },
    (_request, response) => {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end('<!doctype html><title>Karte</title><p>München</p>');
    },
  );
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  port = (server.address() as AddressInfo).port;
});

test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

test('CA-09: münchen.test digitado sem esquema abre o site em HTTPS', async ({ glove: { ui } }) => {
  const bar = ui.getByLabel('Barra de endereço');
  await navigate(ui, `münchen.test:${String(port)}/karte`);
  await expect(ui.getByRole('tab', { name: 'Karte' })).toBeVisible();
  await expect(bar).toHaveValue(`https://münchen.test:${String(port)}/karte`);
  await expect(ui.getByRole('img', { name: /Endereço disfarçado/ })).toBeHidden();
});
