import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, navigate, test } from './glove-app';

// FEAT-114. `/ir?para=X` grava um `window.name` e navega por script (como um clique em link);
// `/gravar` só grava; `/ver` mostra no título o nome que a página encontrou ao abrir.
let server: Server;
let base: (host: string) => string;

const PAGES: Record<string, string> = {
  '/ir': `<script>
    window.name = 'id-123';
    location.href = new URLSearchParams(location.search).get('para');
  </script>`,
  '/gravar': `<title>gravado</title><script>window.name = 'id-456';</script>`,
  '/ver': `<script>document.title = 'nome:' + (window.name || 'vazio');</script>`,
};

test.beforeAll(async () => {
  server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://x').pathname;
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(PAGES[path] ?? 'ok');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  base = (host) => `http://${host}:${String(port)}`;
});

test.afterAll(async () => {
  await new Promise((done) => server.close(done));
});

const goVia = (from: string, to: string) =>
  `${base(from)}/ir?para=${encodeURIComponent(`${base(to)}/ver`)}`;

test('CA-01: no mesmo site, o nome fica', async ({ glove: { ui } }) => {
  await navigate(ui, goVia('loja.test', 'www.loja.test'));
  await expect(ui.getByRole('tab', { name: 'nome:id-123' })).toBeVisible({ timeout: 15_000 });
});

test('CA-02: por link para outro site, o nome some antes dos scripts da página', async ({
  glove: { ui },
}) => {
  await navigate(ui, goVia('loja.test', 'rastreio.test'));
  await expect(ui.getByRole('tab', { name: 'nome:vazio' })).toBeVisible({ timeout: 15_000 });
});

test('CA-03: pela barra, para outro site, o nome some', async ({ glove: { ui } }) => {
  await navigate(ui, `${base('loja.test')}/gravar`);
  await expect(ui.getByRole('tab', { name: 'gravado' })).toBeVisible({ timeout: 15_000 });
  await navigate(ui, `${base('rastreio.test')}/ver`);
  await expect(ui.getByRole('tab', { name: 'nome:vazio' })).toBeVisible({ timeout: 15_000 });
});
