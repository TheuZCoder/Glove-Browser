import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-018. Servidor próprio: ele anota o endereço que realmente chegou e redireciona `/r`.
let site: Server;
let url: (path: string) => string;
const received: string[] = [];

test.beforeAll(async () => {
  site = createServer((request, response) => {
    const path = request.url ?? '/';
    // O ícone da aba (FEAT-089) é outro pedido, sem parâmetros; o teste olha só as páginas.
    if (path === '/favicon.ico') {
      response.statusCode = 404;
      response.end();
      return;
    }
    received.push(path);
    if (path.startsWith('/r')) {
      response.statusCode = 302;
      response.setHeader('location', '/destino?id=1&utm_campaign=promo&gclid=xyz');
      response.end();
      return;
    }
    response.setHeader('content-type', 'text/html; charset=utf-8');
    if (path.startsWith('/origem')) {
      // A página troca de endereço sozinha, como um link: passa por `will-navigate`.
      response.end(`<title>Origem</title><script>
        setTimeout(() => { location.href = '/destino?id=1&utm_source=news&fbclid=abc'; }, 50);
      </script>`);
      return;
    }
    response.end('<title>Destino</title><body>destino</body>');
  });
  await new Promise<void>((done) => site.listen(0, '127.0.0.1', done));
  const { port } = site.address() as AddressInfo;
  url = (path) => `http://127.0.0.1:${String(port)}${path}`;
});

test.afterAll(async () => {
  await new Promise((done) => site.close(done));
});

test.beforeEach(() => {
  received.length = 0;
});

const address = (ui: Page) => ui.getByLabel('Barra de endereço');

test('CA-01: o endereço digitado chega ao site sem os parâmetros de rastreio', async ({
  glove: { ui },
}) => {
  await navigate(ui, url('/destino?id=1&utm_source=news&fbclid=abc'));
  await expect(ui.getByRole('tab', { name: /^Destino/ })).toBeVisible();
  await expect(address(ui)).toHaveValue(url('/destino?id=1'));
  expect(received).toEqual(['/destino?id=1']);
});

test('CA-02: link da página chega limpo', async ({ glove: { ui } }) => {
  await navigate(ui, url('/origem'));
  await expect(ui.getByRole('tab', { name: /^Destino/ })).toBeVisible();
  await expect(address(ui)).toHaveValue(url('/destino?id=1'));
  expect(received.filter((path) => path.startsWith('/destino'))).toEqual(['/destino?id=1']);
});

test('CA-03: redirecionamento com rastreio chega limpo', async ({ glove: { ui } }) => {
  await navigate(ui, url('/r'));
  await expect(ui.getByRole('tab', { name: /^Destino/ })).toBeVisible();
  await expect(address(ui)).toHaveValue(url('/destino?id=1'));
  expect(received.filter((path) => path.startsWith('/destino'))).toEqual(['/destino?id=1']);
});

test('CA-04: com a proteção desligada no site, os parâmetros ficam', async ({ glove: { ui } }) => {
  await navigate(ui, url('/destino?id=1'));
  await expect(ui.getByRole('tab', { name: /^Destino/ })).toBeVisible();
  await ui.getByRole('button', { name: /^Proteção/ }).click();
  await ui.getByRole('switch', { name: 'Proteção neste site' }).click();
  await ui.keyboard.press('Escape');
  received.length = 0;
  await navigate(ui, url('/destino?id=2&utm_source=news'));
  await expect(address(ui)).toHaveValue(url('/destino?id=2&utm_source=news'));
  await expect.poll(() => received).toContain('/destino?id=2&utm_source=news');
});
