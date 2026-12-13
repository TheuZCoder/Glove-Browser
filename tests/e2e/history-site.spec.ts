import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-156: "Mais deste site" e "Apagar o histórico de …" na página de histórico.
test.use({
  pages: {
    '/gatos': '<title>Gatos</title><body style="background:#fff">gatos</body>',
    '/caes': '<title>Cães</title><body style="background:#fff">cães</body>',
    '/peixes': '<title>Peixes</title><body style="background:#fff">peixes</body>',
  },
});

const historyPage = (ui: Page) => ui.getByRole('main', { name: 'Histórico' });
const rows = (ui: Page) => historyPage(ui).getByRole('listitem');

test('CA-05..CA-07: mostra só um site, volta a tudo e apaga o histórico do site', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/gatos', 'a.test'));
  await expect(ui.getByRole('tab', { name: /^Gatos/ })).toBeVisible();
  await navigate(ui, server.url('/caes', 'docs.a.test'));
  await expect(ui.getByRole('tab', { name: /^Cães/ })).toBeVisible();
  await navigate(ui, server.url('/peixes', 'b.test'));
  await expect(ui.getByRole('tab', { name: /^Peixes/ })).toBeVisible();

  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(rows(ui)).toHaveCount(3);

  // CA-05: o filtro da linha de "Cães" (docs.a.test) mostra o site inteiro, com subdomínios.
  await historyPage(ui)
    .getByRole('button', { name: 'Mostrar só o histórico de a.test' })
    .first()
    .click();
  await expect(rows(ui)).toHaveCount(2);
  await expect(historyPage(ui).getByText('Peixes')).toBeHidden();
  const filter = historyPage(ui).getByRole('group', { name: 'Só a.test' });
  await expect(filter.getByRole('button', { name: 'Mostrar tudo' })).toBeFocused();
  await expect(historyPage(ui).getByRole('status')).toHaveText('2 páginas encontradas');
  // Com o filtro ligado, o botão da linha some; "Apagar todo o histórico" também.
  await expect(historyPage(ui).getByRole('button', { name: /^Mostrar só/ })).toHaveCount(0);
  await expect(
    historyPage(ui).getByRole('button', { name: 'Apagar todo o histórico' }),
  ).toHaveCount(0);

  // CA-07: "Mostrar tudo" volta à lista completa.
  await filter.getByRole('button', { name: 'Mostrar tudo' }).click();
  await expect(rows(ui)).toHaveCount(3);

  // CA-06: apagar o site, com confirmação que abre em "Cancelar".
  await historyPage(ui)
    .getByRole('button', { name: 'Mostrar só o histórico de a.test' })
    .first()
    .click();
  await filter.getByRole('button', { name: 'Apagar o histórico de a.test' }).click();
  await expect(filter.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await filter.getByRole('button', { name: 'Apagar', exact: true }).click();

  await expect(filter).toBeHidden();
  await expect(rows(ui)).toHaveCount(1);
  await expect(rows(ui).first()).toContainText('Peixes');
  await expect(
    historyPage(ui).getByRole('searchbox', { name: 'Buscar no histórico' }),
  ).toBeFocused();

  // Fechar e abrir de novo: o que saiu não volta.
  await ui.keyboard.press('Escape');
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(rows(ui)).toHaveCount(1);
});
