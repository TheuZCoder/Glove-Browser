import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, navigate, test } from './glove-app';

// FEAT-104. Um servidor próprio anota os pedidos que chegam. A página de `jornal.test` manda
// um beacon para o próprio site (`/rel-a`) e outro para `metrica.test` (`/rel-b`), tem um link
// com `ping` (`/rel-c`) e uma CSP que manda o relatório da violação para `metrica.test`
// (`/rel-d`). Sem o FEAT-104, chegavam o `ping` e o relatório; o beacon já era barrado pelas
// listas, e agora é barrado mesmo sem regra.
let server: Server;
let base: (host: string) => string;
const received: string[] = [];

const PAGE = (other: string, own: string) => `<title>Noticia</title><body>
  <a id="link" href="/destino" ping="${other}/rel-c" style="font-size:40px">ler</a>
  <script>
    navigator.sendBeacon('${own}/rel-a', 'x');
    const blocked = new Image(); blocked.src = 'data:,'; blocked.src = '${other}/img.png';
    navigator.sendBeacon('${other}/rel-b', 'x');
  </script></body>`;

test.beforeAll(async () => {
  server = createServer((request, response) => {
    const path = request.url ?? '/';
    received.push(path);
    response.setHeader('content-type', 'text/html; charset=utf-8');
    if (path === '/noticia') {
      response.setHeader(
        'content-security-policy',
        `img-src 'self'; report-uri ${base('metrica.test')}/rel-d`,
      );
      response.end(PAGE(base('metrica.test'), base('jornal.test')));
    } else response.end('<title>Destino</title>ok');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  base = (host) => `http://${host}:${String(port)}`;
});

test.afterAll(async () => {
  await new Promise((done) => server.close(done));
});

test('CA-01..CA-03: o beacon do próprio site chega; para outro site, nem beacon, nem ping, nem relatório', async ({
  glove: { app, ui },
}) => {
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  await navigate(ui, `${base('jornal.test')}/noticia`);
  await expect.poll(() => received.includes('/rel-a')).toBe(true);

  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    const contents = page?.webContents;
    if (!contents) return;
    const { x, y } = (await contents.executeJavaScript(
      '(() => { const r = document.getElementById("link").getBoundingClientRect(); return { x: Math.round(r.left + 5), y: Math.round(r.top + 5) }; })()',
    )) as { x: number; y: number };
    contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
  });
  await expect(ui.getByRole('tab', { name: 'Destino' })).toBeVisible();
  await expect.poll(() => received.includes('/destino')).toBe(true);
  expect(received).not.toContain('/rel-b');
  expect(received).not.toContain('/rel-c');
  expect(received).not.toContain('/rel-d');
});
