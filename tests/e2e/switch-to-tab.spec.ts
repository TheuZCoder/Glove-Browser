import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-088: o site já aberto numa aba aparece como "Ir para a aba".

test.use({
  pages: {
    '/gatos': '<title>Gatos pretos</title>gatos',
    '/caes': '<title>Cães felizes</title>cães',
  },
});

const addressBar = (ui: Page) => ui.getByRole('combobox', { name: 'Barra de endereço' });

test('Enter na sugestão vai para a aba aberta, sem abrir outra', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/caes'));
  await expect(ui.getByRole('tab', { name: /^Cães felizes/, selected: true })).toBeVisible();

  await addressBar(ui).fill('gatos');
  const option = ui.getByRole('option').first();
  await expect(option).toContainText('Ir para a aba');
  await addressBar(ui).press('ArrowDown');
  await addressBar(ui).press('Enter');

  await expect(ui.getByRole('tab', { name: /^Gatos pretos/, selected: true })).toBeVisible();
  await expect(ui.locator('.tab')).toHaveCount(2);
});
