import type { Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { violations } from './axe-audit';
import { expect, navigate, test } from './glove-app';

// FEAT-100. Todo `*.test` aponta para o servidor local, inclusive os nomes em Punycode.
const CYRILLIC_APPLE = 'xn--80ak6aa92e.test'; // аррӏе.test, todo em cirílico
const MIXED_APPLE = 'www.xn--pple-43d.test'; // www.аpple.test, um "а" cirílico

/** O endereço que a aba ativa pediu, mesmo que a carga ainda não tenha terminado. */
function activeUrl(ui: Page): Promise<string | undefined> {
  return ui.evaluate(async () => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const result = await glove.browser.getState();
    if (!result.ok) return undefined;
    return result.value.tabs.find(({ id }) => id === result.value.activeTabId)?.url;
  });
}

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

test('CA-08: a sugestão que leva ao domínio disfarçado mostra o aviso; a comum não', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/', CYRILLIC_APPLE));
  await expect(ui.getByRole('img', { name: /^Endereço disfarçado/ })).toBeVisible();
  await navigate(ui, server.url('/', 'apple.test'));
  await expect(ui.getByRole('img', { name: /Endereço disfarçado/ })).toBeHidden();

  // As duas páginas se chamam "Entrar": o título não diz qual é a falsa, o aviso diz.
  await ui.getByRole('combobox', { name: 'Barra de endereço' }).fill('entrar');
  const list = ui.getByRole('listbox', { name: 'Sugestões do histórico e dos favoritos' });
  await expect(list.getByRole('option')).toHaveCount(2);
  const disguised = list.getByRole('option', { name: /Endereço disfarçado: аррӏе\.test/ });
  await expect(disguised).toHaveCount(1);
  await expect(disguised).toContainText('Disfarçado');
  await expect(disguised).not.toContainText(CYRILLIC_APPLE);
  const genuine = list.getByRole('option').filter({ hasText: '//apple.test' });
  await expect(genuine).toHaveCount(1);
  await expect(genuine).not.toContainText('Disfarçado');
  expect(await violations(ui)).toEqual([]);
});

test('CA-09: nome internacional digitado sem https:// abre o site em vez de buscar', async ({
  glove: { ui },
  server,
}) => {
  const port = new URL(server.url('/')).port;
  // Sem esquema, o Glove tenta HTTPS; o servidor de teste só fala HTTP, então basta ver o pedido.
  await navigate(ui, `münchen.test:${port}/`);
  await expect.poll(() => activeUrl(ui)).toBe(`https://xn--mnchen-3ya.test:${port}/`);

  // Texto acentuado sem cara de domínio continua busca.
  await navigate(ui, 'café com leite');
  await expect.poll(() => activeUrl(ui)).toBe('https://duckduckgo.com/?q=caf%C3%A9%20com%20leite');
});
