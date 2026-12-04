import type { Page } from '@playwright/test';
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

type SuggestionsApi = {
  glove: { suggestions: { query(text: string): Promise<{ ok: boolean; value?: unknown[] }> } };
};

/** Quantas sugestões a barra teria para o texto; a lista só pergunta uma vez ao digitar. */
async function historyMatches(ui: Page, text: string): Promise<number> {
  return ui.evaluate(async (query) => {
    const result = await (window as unknown as SuggestionsApi).glove.suggestions.query(query);
    return result.ok ? (result.value?.length ?? 0) : 0;
  }, text);
}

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
  // O aviso vem do endereço digitado; só o título prova que a página abriu e entrou no
  // histórico. Na CI (sandbox ligado, listas baixando) a primeira página demora.
  await expect(ui.getByRole('tab', { name: 'Entrar' })).toBeVisible();
  await navigate(ui, server.url('/', 'apple.test'));
  await expect(ui.getByRole('img', { name: /Endereço disfarçado/ })).toBeHidden();
  await expect.poll(() => historyMatches(ui, 'entrar')).toBe(2);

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

test('CA-09: nome internacional digitado sem protocolo abre o site, não a busca', async ({
  glove: { ui },
  server,
}) => {
  // Sem protocolo, a barra completa com HTTPS; o servidor de teste é HTTP, então a prova é o
  // endereço que a aba tenta abrir (em Unicode na barra), e não uma busca no DuckDuckGo.
  const port = new URL(server.url('/')).port;
  await navigate(ui, `münchen.test:${port}/`);
  const bar = ui.getByLabel('Barra de endereço');
  await expect(bar).toHaveValue(`https://münchen.test:${port}/`);
  await expect(bar).not.toHaveValue(/duckduckgo/);
});

test('CA-10: o histórico e os favoritos mostram o aviso no lugar do domínio disfarçado', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/', CYRILLIC_APPLE));
  await expect(ui.getByRole('tab', { name: 'Entrar' })).toBeVisible();
  await ui.getByRole('button', { name: 'Favoritar esta página' }).click();
  await navigate(ui, server.url('/', 'apple.test'));
  await expect(ui.getByRole('img', { name: /Endereço disfarçado/ })).toBeHidden();

  // Histórico: as duas se chamam "Entrar"; só a falsa troca o domínio pelo aviso.
  await expect.poll(() => historyMatches(ui, 'entrar')).toBe(2);
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  const history = ui.getByRole('main', { name: 'Histórico' });
  await expectOnlyDisguisedWarns(history);
  expect(await violations(ui)).toEqual([]);
  await ui.keyboard.press('Escape');

  // Favoritos: o favorito da página falsa também avisa.
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).click();
  const bookmarks = ui.getByRole('main', { name: 'Favoritos' });
  const warning = bookmarks.getByRole('img', { name: /^Endereço disfarçado: аррӏе\.test/ });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText('Disfarçado');
  expect(await violations(ui)).toEqual([]);
});

/** Na lista, só a entrada do domínio disfarçado avisa; a verdadeira mostra o domínio. */
async function expectOnlyDisguisedWarns(list: ReturnType<Page['getByRole']>): Promise<void> {
  const entries = list.getByRole('button', { name: /^Entrar/ });
  await expect(entries).toHaveCount(2);
  const disguised = entries.filter({ hasText: 'Disfarçado' });
  await expect(disguised).toHaveCount(1);
  await expect(disguised).toHaveAccessibleName(/Endereço disfarçado: аррӏе\.test/);
  await expect(disguised).not.toContainText(CYRILLIC_APPLE);
  const genuine = entries.filter({ hasText: 'apple.test' }).filter({ hasNotText: 'Disfarçado' });
  await expect(genuine).toHaveCount(1);
}
