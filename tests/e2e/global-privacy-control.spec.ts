import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-076 (RF-PRV-23). O servidor anota o Sec-GPC que chegou; a página mostra no título o que
// `navigator.globalPrivacyControl` diz.

let server: Server;
let url: string;
const received: string[] = [];

test.use({ launchArgs: ['--no-proxy-server'] });

test.beforeAll(async () => {
  server = createServer((request, response) => {
    received.push(String(request.headers['sec-gpc'] ?? ''));
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(
      `<script>document.title = 'gpc:' + String(navigator.globalPrivacyControl);</script>`,
    );
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/`;
});

test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

test('CA-01 e CA-02: o site recebe Sec-GPC: 1 e a página lê o sinal', async ({ glove: { ui } }) => {
  await navigate(ui, url);
  await expect(ui.getByRole('tab', { name: 'gpc:true' })).toBeVisible();
  expect(received.at(-1)).toBe('1');
});

test('CA-03: a janela privada também manda o sinal', async ({ glove: { app, ui } }) => {
  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, url);
  await expect(privateUi.getByRole('tab', { name: 'gpc:true' })).toBeVisible();
  expect(received.at(-1)).toBe('1');
});
