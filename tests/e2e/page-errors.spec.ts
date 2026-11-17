import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, navigate, test } from './glove-app';

// FEAT-014. Cada falha mostra a página do Glove com uma explicação própria e "Tentar novamente".
// Tudo acontece em loopback ou no resolvedor do teste, sem depender da internet.

test.use({
  // Na nuvem, o HTTPS passaria por um proxy; aqui o erro de TLS precisa vir do servidor local.
  launchArgs: ['--no-proxy-server'],
  pages: { '/': '<title>Inicio</title><body>ok</body>' },
});

test('CA-01: endereço que não existe explica que o site não foi encontrado', async ({
  glove: { ui },
}) => {
  // `.invalid` não passa para HTTPS (FEAT-011) e o resolvedor do teste não o conhece.
  await navigate(ui, 'http://nada.invalid/');
  await expect(ui.getByRole('heading', { name: 'Este site não foi encontrado' })).toBeVisible();
  await expect(ui.getByText('ERR_NAME_NOT_RESOLVED')).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
});

/** Uma porta que estava livre agora há pouco: ninguém atende nela. */
async function closedPort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((done) => probe.listen(0, '127.0.0.1', done));
  const { port } = probe.address() as AddressInfo;
  await new Promise((done) => probe.close(done));
  return port;
}

test('CA-02: conexão recusada explica que o site não respondeu', async ({ glove: { ui } }) => {
  // Uma porta alta: as baixas, como a 1, o Chromium recusa antes de tentar (ERR_UNSAFE_PORT).
  await navigate(ui, `http://127.0.0.1:${String(await closedPort())}/`);
  await expect(
    ui.getByRole('heading', { name: 'Não foi possível conectar ao site' }),
  ).toBeVisible();
  await expect(ui.getByText('ERR_CONNECTION_REFUSED')).toBeVisible();
});

test('CA-03: falha de TLS não abre a página e não oferece ignorar o erro', async ({
  glove: { ui },
  server,
}) => {
  // O servidor de teste só fala HTTP: o aperto de mão TLS falha.
  await navigate(ui, server.url('/').replace('http://', 'https://'));
  await expect(
    ui.getByRole('heading', { name: 'A conexão com este site não é segura' }),
  ).toBeVisible();
  await expect(ui.getByRole('button', { name: /HTTP/ })).toHaveCount(0);
});

test('CA-04: "Tentar novamente" abre a página quando o problema passa', async ({
  glove: { ui },
}) => {
  // Servidor que derruba a primeira conexão sem responder e atende as próximas.
  let attempts = 0;
  const flaky = createServer((request, response) => {
    attempts += 1;
    if (attempts === 1) {
      request.socket.destroy();
      return;
    }
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end('<title>Voltou</title><body>ok</body>');
  });
  await new Promise<void>((done) => flaky.listen(0, '127.0.0.1', done));
  const { port } = flaky.address() as AddressInfo;
  try {
    await navigate(ui, `http://127.0.0.1:${port}/`);
    await expect(ui.getByText('ERR_EMPTY_RESPONSE')).toBeVisible();
    await ui.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(ui.getByRole('tab', { name: 'Voltou' })).toBeVisible();
    await expect(ui.getByRole('alert')).toBeHidden();
  } finally {
    await new Promise((done) => flaky.close(done));
  }
});
