import { violations } from './axe-audit';
import { expect, navigate, test } from './glove-app';

// FEAT-100. Todo `*.test` aponta para o servidor local, inclusive os nomes em Punycode.
const CYRILLIC_APPLE = 'xn--80ak6aa92e.test'; // аррӏе.test, todo em cirílico
const MIXED_APPLE = 'www.xn--pple-43d.test'; // www.аpple.test, um "а" cirílico

test.use({
  pages: {
    '/': '<title>Entrar</title><body><input type="password"></body>',
  },
});

test('CA-01/CA-02/CA-04: domínio que imita outro troca o cadeado pelo aviso; o comum não', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/', CYRILLIC_APPLE));
  await expect(ui.getByRole('tab', { name: 'Entrar' })).toBeVisible();
  const warning = ui.getByRole('img', { name: /^Endereço disfarçado: аррӏе\.test/ });
  await expect(warning).toBeVisible();
  await expect(warning).toHaveAccessibleName(/se parece com apple\.test, mas não é/);
  await expect(warning).toContainText('Disfarçado');
  expect(await violations(ui)).toEqual([]);

  await navigate(ui, server.url('/', MIXED_APPLE));
  await expect(
    ui.getByRole('img', { name: /^Endereço disfarçado: www\.аpple\.test .*www\.apple\.test/ }),
  ).toBeVisible();

  // CA-03: o endereço comum não avisa.
  await navigate(ui, server.url('/', 'apple.test'));
  await expect(ui.getByRole('tab', { name: 'Entrar' })).toBeVisible();
  await expect(ui.getByRole('img', { name: /Endereço disfarçado/ })).toBeHidden();
});

test('CA-06/CA-07: a barra mostra o nome internacional legítimo em Unicode; o disfarce não', async ({
  glove: { ui },
  server,
}) => {
  const bar = ui.getByLabel('Barra de endereço');
  const punycodeUrl = server.url('/', 'xn--mnchen-3ya.test'); // münchen.test
  await navigate(ui, punycodeUrl);
  await expect(ui.getByRole('tab', { name: 'Entrar' })).toBeVisible();
  const readable = punycodeUrl.replace('xn--mnchen-3ya.test', 'münchen.test');
  await expect(bar).toHaveValue(readable);

  // Enter no nome legível abre o mesmo site, e a barra continua legível.
  await navigate(ui, readable);
  await expect(bar).toHaveValue(readable);
  await expect(ui.getByRole('img', { name: /Endereço disfarçado/ })).toBeHidden();

  // O disfarce fica em Punycode na barra, com o aviso no lugar do cadeado.
  const disguised = server.url('/', CYRILLIC_APPLE);
  await navigate(ui, disguised);
  await expect(ui.getByRole('img', { name: /^Endereço disfarçado/ })).toBeVisible();
  await expect(bar).toHaveValue(disguised);
});
