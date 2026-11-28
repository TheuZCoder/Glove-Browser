import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { connect, createServer, type AddressInfo, type Server, type Socket } from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import type { ProxySettings } from '../../src/contracts/proxy';
import { expect, launchGlove, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-033. Os sites destes testes têm nome sem ponto: o DNS de teste do Glove não resolve
// nenhum deles, então a página só abre se o nome for resolvido pelo proxy (sem vazar DNS).
test.use({ pages: { '/pagina': '<title>Pagina via proxy</title><body>ok</body>' } });

type RecordingProxy = { port: number; hosts: string[]; close: () => Promise<void> };

function listen(server: Server | HttpServer): Promise<number> {
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => {
      done((server.address() as AddressInfo).port);
    }),
  );
}

/**
 * Proxy SOCKS5 mínimo: anota o nome pedido e liga a conexão ao servidor de páginas do teste.
 * Só aceita CONNECT por nome (ATYP 3), que é o que prova que o DNS foi feito pelo proxy.
 */
async function startSocksProxy(targetPort: number): Promise<RecordingProxy> {
  const hosts: string[] = [];
  const sockets = new Set<Socket>();
  const server = createServer((client) => {
    sockets.add(client);
    client.on('close', () => sockets.delete(client));
    client.on('error', () => undefined);
    let stage: 'greeting' | 'request' | 'piped' = 'greeting';
    let buffer = Buffer.alloc(0);
    client.on('data', (chunk) => {
      if (stage === 'piped') return;
      buffer = Buffer.concat([buffer, chunk]);
      if (stage === 'greeting') {
        if (buffer.length < 2 || buffer.length < 2 + (buffer[1] ?? 0)) return;
        buffer = buffer.subarray(2 + (buffer[1] ?? 0));
        stage = 'request';
        client.write(Buffer.from([5, 0]));
      }
      // Daqui em diante, o pedido de conexão.
      if (buffer.length < 5) return;
      if (buffer[3] !== 3) {
        // Endereço já resolvido (IPv4/IPv6): seria DNS local. Recusa.
        client.end(Buffer.from([5, 8, 0, 1, 0, 0, 0, 0, 0, 0]));
        return;
      }
      const length = buffer[4] ?? 0;
      if (buffer.length < 5 + length + 2) return;
      hosts.push(buffer.subarray(5, 5 + length).toString('utf8'));
      const rest = buffer.subarray(5 + length + 2);
      stage = 'piped';
      const upstream = connect(targetPort, '127.0.0.1', () => {
        client.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0]));
        if (rest.length > 0) upstream.write(rest);
        client.pipe(upstream).pipe(client);
      });
      upstream.on('error', () => client.destroy());
    });
  });
  const port = await listen(server);
  return {
    port,
    hosts,
    close: () =>
      new Promise((done) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => {
          done();
        });
      }),
  };
}

/** Proxy HTTP mínimo: anota o nome do pedido em forma absoluta e responde ele mesmo. */
async function startHttpProxy(): Promise<RecordingProxy> {
  const hosts: string[] = [];
  const server = createHttpServer((request, response) => {
    hosts.push(new URL(request.url ?? '/', 'http://invalido').hostname);
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end('<title>Pagina via proxy HTTP</title>');
  });
  const port = await listen(server);
  return {
    port,
    hosts,
    close: () =>
      new Promise((done) => {
        server.closeAllConnections();
        server.close(() => {
          done();
        });
      }),
  };
}

function setProxy(ui: Page, proxy: ProxySettings): Promise<boolean> {
  return ui.evaluate(async (input) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    return (await glove.settings.setProxy(input)).ok;
  }, proxy);
}

function savedProxy(userDataDir: string): unknown {
  const path = join(userDataDir, 'preferences.json');
  if (!existsSync(path)) return undefined;
  return (JSON.parse(readFileSync(path, 'utf8')) as { proxy?: unknown }).proxy;
}

function targetPortOf(url: string): number {
  return Number(new URL(url).port);
}

const settingsPage = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });

test('CA-01/CA-05: SOCKS5 pelas configurações, com o nome resolvido pelo proxy', async ({
  glove: { ui, userDataDir },
  server,
}) => {
  const proxy = await startSocksProxy(targetPortOf(server.url('/')));
  try {
    await ui.getByRole('button', { name: 'Configurações' }).click();
    const section = settingsPage(ui).getByRole('region', { name: 'Proteção de IP' });
    await expect(section.getByTestId('proxy-current')).toHaveText('Nenhum proxy configurado.');

    // CA-05: endereço com esquema é recusado e nada é gravado.
    await section.getByLabel('Endereço do proxy').fill('socks5://127.0.0.1');
    await section.getByLabel('Porta').fill(String(proxy.port));
    await section.getByRole('button', { name: 'Salvar proxy' }).click();
    await expect(section.getByRole('status')).toContainText('Endereço do proxy inválido');
    expect(savedProxy(userDataDir)).toBeUndefined();

    await section.getByLabel('Endereço do proxy').fill('127.0.0.1');
    await section.getByRole('button', { name: 'Salvar proxy' }).click();
    await expect(section.getByRole('status')).toHaveText('Proxy salvo.');
    await expect(section.getByTestId('proxy-current')).toHaveText(
      `Em uso: SOCKS5 127.0.0.1:${String(proxy.port)}`,
    );
    expect(savedProxy(userDataDir)).toEqual({
      server: { kind: 'socks5', host: '127.0.0.1', port: proxy.port },
      normalWindows: true,
      privateWindows: true,
    });
    await ui.keyboard.press('Escape');
    await expect(settingsPage(ui)).toBeHidden();

    await expect(ui.getByTestId('proxy-indicator')).toBeVisible();
    await navigate(ui, 'http://pelo-socks/pagina');
    await expect(ui.getByRole('tab', { name: 'Pagina via proxy' })).toBeVisible();
    expect(proxy.hosts).toContain('pelo-socks');
  } finally {
    await proxy.close();
  }
});

test('CA-02: proxy HTTP', async ({ glove: { ui } }) => {
  const proxy = await startHttpProxy();
  try {
    expect(
      await setProxy(ui, {
        server: { kind: 'http', host: '127.0.0.1', port: proxy.port },
        normalWindows: true,
        privateWindows: true,
      }),
    ).toBe(true);
    await navigate(ui, 'http://pelo-http/pagina');
    await expect(ui.getByRole('tab', { name: 'Pagina via proxy HTTP' })).toBeVisible();
    // A página e o ícone dela (FEAT-089) vão pelo proxy, ao mesmo host e a nenhum outro.
    expect(new Set(proxy.hosts)).toEqual(new Set(['pelo-http']));
  } finally {
    await proxy.close();
  }
});

test('CA-03: proxy só nas janelas privadas', async ({ glove: { app, ui }, server }) => {
  const proxy = await startSocksProxy(targetPortOf(server.url('/')));
  try {
    await setProxy(ui, {
      server: { kind: 'socks5', host: '127.0.0.1', port: proxy.port },
      normalWindows: false,
      privateWindows: true,
    });
    await navigate(ui, 'http://na-normal/pagina');
    await expect(ui.getByRole('heading', { name: 'Este site não foi encontrado' })).toBeVisible();
    await expect(ui.getByTestId('proxy-indicator')).toBeHidden();

    const privateUi = await openPrivateWindow(app, ui);
    await expect(privateUi.getByTestId('proxy-indicator')).toBeVisible();
    await navigate(privateUi, 'http://na-privada/pagina');
    await expect(privateUi.getByRole('tab', { name: 'Pagina via proxy' })).toBeVisible();
    // A página e o ícone dela (FEAT-089) vão pelo proxy, ao mesmo host e a nenhum outro.
    expect(new Set(proxy.hosts)).toEqual(new Set(['na-privada']));
  } finally {
    await proxy.close();
  }
});

test('CA-04/CA-07: proxy fora do ar não deixa a página sair direto; removê-lo devolve a rede', async ({
  glove: { ui },
  server,
}) => {
  const proxy = await startSocksProxy(targetPortOf(server.url('/')));
  const deadPort = proxy.port;
  await proxy.close();
  await setProxy(ui, {
    server: { kind: 'socks5', host: '127.0.0.1', port: deadPort },
    normalWindows: true,
    privateWindows: true,
  });
  // O servidor de teste está no ar: sem o proxy, a página abriria.
  await navigate(ui, server.url('/pagina'));
  await expect(ui.getByRole('heading', { name: 'O proxy não respondeu' })).toBeVisible();

  // CA-07: sem o proxy, a sessão volta ao caminho de antes e a página abre.
  await setProxy(ui, { server: null, normalWindows: true, privateWindows: true });
  await expect(ui.getByTestId('proxy-indicator')).toBeHidden();
  await navigate(ui, server.url('/pagina'));
  await expect(ui.getByRole('tab', { name: 'Pagina via proxy' })).toBeVisible();
});

test('CA-06: o proxy salvo vale desde a primeira página ao reabrir', async ({
  glove: { app, ui, userDataDir },
  server,
}) => {
  const proxy = await startSocksProxy(targetPortOf(server.url('/')));
  try {
    await setProxy(ui, {
      server: { kind: 'socks5', host: '127.0.0.1', port: proxy.port },
      normalWindows: true,
      privateWindows: false,
    });
    await expect.poll(() => savedProxy(userDataDir)).toBeTruthy();
    await app.close();

    const again = await launchGlove(userDataDir);
    try {
      await expect(again.ui.getByTestId('proxy-indicator')).toBeVisible();
      await navigate(again.ui, 'http://depois-de-reabrir/pagina');
      await expect(again.ui.getByRole('tab', { name: 'Pagina via proxy' })).toBeVisible();
      expect(proxy.hosts).toContain('depois-de-reabrir');
    } finally {
      await again.app.close();
    }
  } finally {
    await proxy.close();
  }
});
