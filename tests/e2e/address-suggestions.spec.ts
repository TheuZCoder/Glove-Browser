import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-021.
test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title><body style="background:#fff">gatos</body>',
    '/caes': '<title>Cães felizes</title><body style="background:#fff">cães</body>',
  },
});

const addressBar = (ui: Page) => ui.getByRole('combobox', { name: 'Barra de endereço' });
const suggestions = (ui: Page) =>
  ui.getByRole('listbox', { name: 'Sugestões do histórico e dos favoritos' });

test('CA-01..CA-04: sugere do histórico e dos favoritos, com teclado e clique', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Favoritar esta página' }).click();
  await navigate(ui, server.url('/caes'));
  await expect(ui.getByRole('tab', { name: /^Cães felizes/ })).toBeVisible();

  // CA-01: o título visitado aparece; o favorito vem primeiro e não se repete.
  await addressBar(ui).fill('gatos');
  await expect(suggestions(ui).getByRole('option')).toHaveCount(1);
  await expect(suggestions(ui).getByRole('option').first()).toContainText('Gatos pretos');
  await addressBar(ui).fill('127.0.0.1');
  await expect(suggestions(ui).getByRole('option')).toHaveCount(2);
  await expect(suggestions(ui).getByRole('option').first()).toContainText('Gatos pretos');

  // CA-02: setas escolhem e Enter abre a sugestão.
  await addressBar(ui).press('ArrowDown');
  await addressBar(ui).press('ArrowDown');
  await expect(suggestions(ui).getByRole('option', { selected: true })).toContainText('Cães');
  await addressBar(ui).press('Enter');
  await expect(suggestions(ui)).toBeHidden();
  await expect(addressBar(ui)).toHaveValue(server.url('/caes'));

  // CA-03: Esc fecha a lista e o texto digitado continua.
  await addressBar(ui).fill('gatos');
  await expect(suggestions(ui)).toBeVisible();
  await addressBar(ui).press('Escape');
  await expect(suggestions(ui)).toBeHidden();
  await expect(addressBar(ui)).toHaveValue('gatos');

  // CA-04: clicar abre.
  await addressBar(ui).fill('pretos');
  await suggestions(ui).getByRole('option').first().click();
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();

  // Nada combina: sem lista.
  await addressBar(ui).fill('zzz não existe');
  await ui.waitForTimeout(300);
  await expect(suggestions(ui)).toBeHidden();
});
