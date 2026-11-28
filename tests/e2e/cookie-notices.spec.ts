import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { generate } from 'selfsigned';
import { expect, navigate, test } from './glove-app';

// FEAT-079 (RF-ADB-09). `kamada.com` tem uma regra na lista de avisos de cookies do uBlock
// (`kamada.com###cookieAlert`) e aponta para o servidor de teste, que fala HTTPS com certificado
// de teste. A página mostra no título se o aviso ficou visível. Depende das listas embutidas
// (`npm run filters:build`), como os outros testes do bloqueador. Com `<!doctype html>`: em modo
// quirks, o Chromium não casa o id com maiúsculas do CSS injetado no início do documento.
const SITE = 'kamada.com';

let server: Server;
let port: number;

test.use({
  launchArgs: [
    `--host-resolver-rules=MAP *.test 127.0.0.1, MAP ${SITE} 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`,
    '--ignore-certificate-errors',
    '--no-proxy-server',
  ],
});

test.beforeAll(async () => {
  const certificate = await generate([{ name: 'commonName', value: 'glove-e2e' }], {
    keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: SITE }] }],
  });
  server = createServer(
    { key: certificate.private, cert: certificate.cert },
    (_request, response) => {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end(`<!doctype html><title>abrindo</title>
      <div id="cookieAlert">Este site usa cookies. <button>Aceitar</button></div>
      <script>
        // O CSS do bloqueador chega por outro caminho; espera até 5 s por ele.
        let tries = 0;
        const check = setInterval(() => {
          const display = getComputedStyle(document.getElementById('cookieAlert')).display;
          if (display !== 'none' && ++tries < 100) return;
          clearInterval(check);
          document.title = 'aviso:' + (display === 'none' ? 'escondido' : 'visivel');
        }, 50);
      </script>`);
    },
  );
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  port = (server.address() as AddressInfo).port;
});

test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

test('CA-01: o aviso de cookies do site some sem clicar em nada', async ({ glove: { ui } }) => {
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  await navigate(ui, `https://${SITE}:${String(port)}/`);
  await expect(ui.getByRole('tab', { name: 'aviso:escondido' })).toBeVisible();
});
