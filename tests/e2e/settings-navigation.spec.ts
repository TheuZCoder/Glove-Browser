import type { Page } from '@playwright/test';
import { expect, test } from './glove-app';

// FEAT-076: configurações em grupos, com navegação lateral, busca e opções com setas.

const openSettings = async (ui: Page) => {
  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  await expect(settings(ui)).toBeVisible();
};
const settings = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });
const search = (ui: Page) =>
  settings(ui).getByRole('searchbox', { name: 'Buscar nas configurações' });
const nav = (ui: Page) =>
  settings(ui).getByRole('navigation', { name: 'Seções das configurações' });

test('CA-01: seis grupos com título, na ordem da navegação', async ({ glove: { ui } }) => {
  await openSettings(ui);
  const groups = ['Geral', 'Privacidade e segurança', 'Bloqueador', 'Rede', 'Desempenho', 'Sobre'];
  await expect(settings(ui).getByRole('heading', { level: 2 })).toHaveText(groups);
  await expect(nav(ui).getByRole('button')).toHaveText(groups);
  await expect(
    settings(ui).getByRole('heading', { level: 3, name: 'Proteção de IP' }),
  ).toBeVisible();
});

test('CA-02: a navegação leva ao grupo, põe o foco no título e marca o item', async ({
  glove: { ui },
}) => {
  await openSettings(ui);
  await nav(ui).getByRole('button', { name: 'Rede' }).click();
  const title = settings(ui).getByRole('heading', { level: 2, name: 'Rede' });
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  await expect(nav(ui).getByRole('button', { name: 'Rede' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('CA-03 e CA-04: a busca filtra sem acento nem caixa, e avisa quando não acha', async ({
  glove: { ui },
}) => {
  await openSettings(ui);
  await expect(search(ui)).toBeFocused();

  await search(ui).fill('Próxy');
  await expect(settings(ui).getByRole('region')).toHaveCount(1);
  await expect(ui.getByRole('region', { name: 'Proteção de IP' })).toBeVisible();
  await expect(nav(ui).getByRole('button')).toHaveText(['Rede']);
  await expect(settings(ui).getByRole('status').first()).toHaveText('1 seção encontrada');

  await search(ui).fill('xyzzy');
  await expect(settings(ui).getByRole('region')).toHaveCount(0);
  await expect(
    settings(ui).getByText('Nenhuma configuração encontrada para "xyzzy".'),
  ).toBeVisible();
});

test('CA-05: Esc limpa a busca primeiro e só depois fecha', async ({ glove: { ui } }) => {
  await openSettings(ui);
  await search(ui).fill('cookies');
  await ui.keyboard.press('Escape');
  await expect(search(ui)).toHaveValue('');
  await expect(settings(ui)).toBeVisible();
  await expect(ui.getByRole('region', { name: 'Proteção de IP' })).toBeVisible();

  await ui.keyboard.press('Escape');
  await expect(settings(ui)).toBeHidden();
});

test('CA-06: setas trocam a opção e levam o foco; só a escolhida está no Tab', async ({
  glove: { ui },
}) => {
  await openSettings(ui);
  const group = ui.getByRole('region', { name: 'Uso de memória' }).getByRole('radiogroup');
  const radio = (name: string) => group.getByRole('radio', { name: new RegExp(`^${name}`) });
  await expect(radio('Equilíbrio')).toHaveAttribute('aria-checked', 'true');
  await expect(group.locator('[role="radio"][tabindex="0"]')).toHaveCount(1);

  await radio('Equilíbrio').focus();
  await ui.keyboard.press('ArrowDown');
  await expect(radio('Desempenho')).toHaveAttribute('aria-checked', 'true');
  await expect(radio('Desempenho')).toBeFocused();
  await ui.keyboard.press('Home');
  await expect(radio('Economia')).toHaveAttribute('aria-checked', 'true');
  await expect(radio('Economia')).toHaveAttribute('tabindex', '0');
  await expect(radio('Desempenho')).toHaveAttribute('tabindex', '-1');
});
