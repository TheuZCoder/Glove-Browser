import type { Locator, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-128: quem usa leitor de tela ouve quantos resultados a busca achou, sem sair do campo.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title>gatos',
    '/caes': '<title>Cães felizes</title>cães',
  },
});

/** A região "status" (aria-live educada) dentro de `scope`; o leitor de tela lê o que muda nela. */
const status = (scope: Locator) => scope.getByRole('status');

async function openTwoPages(ui: Page, url: (path: string) => string): Promise<void> {
  await navigate(ui, url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, url('/caes'));
  await expect(ui.getByRole('tab', { name: /^Cães felizes/, selected: true })).toBeVisible();
}

test('CA-01: a busca do histórico anuncia quantas páginas achou', async ({
  glove: { ui },
  server,
}) => {
  await openTwoPages(ui, (path) => server.url(path));
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  const history = ui.getByRole('main', { name: 'Histórico' });
  const search = history.getByRole('searchbox', { name: 'Buscar no histórico' });

  // Sem busca, nada a anunciar: a lista inteira não é resultado de nada.
  await expect(status(history)).toHaveText('');
  await search.fill('gatos');
  await expect(status(history)).toHaveText('1 página encontrada');
  await search.fill('felizes pretos');
  await expect(status(history)).toHaveText('Nenhuma página encontrada');
  await search.fill('127.0.0.1');
  await expect(status(history)).toHaveText('2 páginas encontradas');
  await expect(search).toBeFocused();
});

test('CA-02: a busca nas abas anuncia quantas abas achou', async ({ glove: { ui }, server }) => {
  await openTwoPages(ui, (path) => server.url(path));
  await ui.getByRole('button', { name: 'Buscar nas abas (Ctrl+Shift+A)' }).click();
  const dialog = ui.getByRole('dialog', { name: 'Buscar nas abas' });
  const input = dialog.getByRole('combobox', { name: 'Título ou endereço da aba' });

  await expect(status(dialog)).toHaveText('');
  await input.fill('cães');
  await expect(status(dialog)).toHaveText('1 aba encontrada');
  await input.fill('/');
  await expect(status(dialog)).toHaveText('2 abas encontradas');

  // Sem resultado, o campo não aponta para uma lista que sumiu.
  await input.fill('zebra');
  await expect(status(dialog)).toHaveText('Nenhuma aba encontrada');
  await expect(input).not.toHaveAttribute('aria-controls');
  await expect(input).toBeFocused();
});
