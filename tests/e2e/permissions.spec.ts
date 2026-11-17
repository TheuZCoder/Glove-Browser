import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-006. A página pede permissão para notificações ao carregar e mostra a resposta no título.
// O iframe é de outro site e também pede: ele nunca pode abrir o diálogo.
const ASKING_PAGE = `<title>esperando</title><body><script>
  Notification.requestPermission().then((answer) => {
    document.title = 'resposta:' + answer;
    parent.postMessage(answer, '*');
  });
</script></body>`;
// Página que embute a de cima a partir de outro site e mostra no título o que o iframe recebeu.
const EMBEDDING_PAGE = `<title>esperando</title><body><script>
  addEventListener('message', (event) => { document.title = 'iframe:' + event.data; });
  const frame = document.createElement('iframe');
  frame.src = 'http://widget.beta.test:' + location.port + '/pede';
  document.body.append(frame);
</script></body>`;

test.use({
  pages: {
    '/pede': ASKING_PAGE,
    '/embute': EMBEDDING_PAGE,
  },
});

const prompt = (ui: Page) => ui.getByRole('alertdialog');
const answered = (ui: Page, answer: string) =>
  expect(ui.getByRole('tab', { name: `resposta:${answer}` })).toBeVisible();

/** `undefined` enquanto o Glove não gravou preferências. */
function savedPermissions(userDataDir: string): unknown {
  const path = join(userDataDir, 'preferences.json');
  if (!existsSync(path)) return undefined;
  const file = readFileSync(path, 'utf8');
  return (JSON.parse(file) as { sitePermissions?: unknown }).sitePermissions;
}

test('CA-01/CA-02: o diálogo mostra o site e o pedido; bloquear nega e é lembrado', async ({
  glove: { ui, userDataDir },
  server,
}) => {
  const url = server.url('/pede', 'news.alpha.test');
  await navigate(ui, url);
  await expect(prompt(ui)).toBeVisible();
  await expect(ui.getByTestId('permission-site')).toHaveText('alpha.test');
  await expect(prompt(ui)).toContainText('Mostrar notificações');

  await ui.getByRole('button', { name: 'Bloquear' }).click();
  await answered(ui, 'denied');
  await expect(prompt(ui)).toBeHidden();
  await expect
    .poll(() => savedPermissions(userDataDir))
    .toEqual({ 'alpha.test': { notifications: 'block' } });

  // A decisão vale para o site todo, sem perguntar de novo.
  await navigate(ui, server.url('/pede', 'www.alpha.test'));
  await answered(ui, 'denied');
  await expect(prompt(ui)).toBeHidden();
});

test('CA-03: "desta vez" concede até a página trocar e não grava nada', async ({
  glove: { ui, userDataDir },
  server,
}) => {
  await navigate(ui, server.url('/pede', 'alpha.test'));
  await ui.getByRole('button', { name: 'Permitir desta vez' }).click();
  await answered(ui, 'granted');
  expect(savedPermissions(userDataDir)).toBeUndefined();

  await ui.getByRole('button', { name: 'Recarregar' }).click();
  await expect(prompt(ui)).toBeVisible();
  // CA-05: fechar sem escolher nega.
  await ui.keyboard.press('Escape');
  await answered(ui, 'denied');
});

test('CA-04: "sempre neste site" grava e não pergunta de novo', async ({
  glove: { ui, userDataDir },
  server,
}) => {
  await navigate(ui, server.url('/pede', 'alpha.test'));
  await ui.getByRole('button', { name: 'Sempre neste site' }).click();
  await answered(ui, 'granted');
  await expect
    .poll(() => savedPermissions(userDataDir))
    .toEqual({ 'alpha.test': { notifications: 'allow' } });

  await ui.getByRole('button', { name: 'Recarregar' }).click();
  await answered(ui, 'granted');
  await expect(prompt(ui)).toBeHidden();

  // Outro site continua precisando perguntar.
  await navigate(ui, server.url('/pede', 'beta.test'));
  await expect(ui.getByTestId('permission-site')).toHaveText('beta.test');
});

test('CA-06: um iframe de outro site não abre o diálogo e fica sem a permissão', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/embute', 'alpha.test'));
  await expect(ui.getByRole('tab', { name: 'iframe:denied' })).toBeVisible();
  await expect(prompt(ui)).toBeHidden();
});

test('CA-07: na janela privada não há "sempre" e nada é gravado', async ({
  glove: { app, ui, userDataDir },
  server,
}) => {
  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/pede', 'alpha.test'));
  await expect(prompt(privateUi)).toBeVisible();
  await expect(privateUi.getByRole('button', { name: 'Sempre neste site' })).toBeHidden();
  await privateUi.getByRole('button', { name: 'Bloquear' }).click();
  await answered(privateUi, 'denied');
  expect(savedPermissions(userDataDir)).toBeUndefined();
});
