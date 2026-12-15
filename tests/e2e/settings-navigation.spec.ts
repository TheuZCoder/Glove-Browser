import type { Page } from '@playwright/test';
import { expect, test } from './glove-app';

// FEAT-081: configurações em grupos, com navegação lateral, busca e opções com setas.

const openSettings = async (ui: Page) => {
  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  await expect(settings(ui)).toBeVisible();
};
const settings = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });
const search = (ui: Page) =>
  settings(ui).getByRole('searchbox', { name: 'Buscar nas configurações' });
const nav = (ui: Page) =>
  settings(ui).getByRole('navigation', { name: 'Seções das configurações' });
/** Só os grupos (primeiro nível); as seções do grupo aberto aparecem abaixo (FEAT-083). */
const groupButtons = (ui: Page) => nav(ui).locator('.settings-nav-group');

test('CA-01: seis grupos com título, na ordem da navegação', async ({ glove: { ui } }) => {
  await openSettings(ui);
  const groups = ['Geral', 'Privacidade e segurança', 'Bloqueador', 'Rede', 'Desempenho', 'Sobre'];
  await expect(settings(ui).getByRole('heading', { level: 2 })).toHaveText(groups);
  await expect(groupButtons(ui)).toHaveText(groups);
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

// FEAT-083: a navegação lateral leva direto a cada seção.

test('FEAT-083 CA-01: o grupo na tela abre as suas seções na navegação', async ({
  glove: { ui },
}) => {
  await openSettings(ui);
  const sections = nav(ui).locator('.settings-nav-sections button');
  await expect(sections).toHaveText([
    'Buscador',
    'Aparência',
    'Vídeos',
    'Ao abrir o Glove',
    'Downloads',
    'Atalhos do teclado',
    'Controle virtual (mouse e teclado)',
    'Backup',
    'Pasta de sincronização',
  ]);

  await groupButtons(ui).filter({ hasText: 'Rede' }).click();
  await expect(sections).toHaveText(['Proteção de IP', 'Chamadas e jogos na nuvem', 'DNS seguro']);
});

test('FEAT-083 CA-02: clicar numa seção rola até ela, foca o título e marca o item', async ({
  glove: { ui },
}) => {
  await openSettings(ui);
  await groupButtons(ui).filter({ hasText: 'Privacidade' }).click();
  const item = nav(ui).getByRole('button', { name: 'Limpar ao sair' });
  await item.click();

  const title = settings(ui).getByRole('heading', { level: 3, name: 'Limpar ao sair' });
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  await expect(item).toHaveAttribute('aria-current', 'location');
  await expect(groupButtons(ui).filter({ hasText: 'Privacidade' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('FEAT-083 CA-03: setas andam entre os itens da navegação; Enter leva à seção', async ({
  glove: { ui },
}) => {
  await openSettings(ui);
  await groupButtons(ui).first().focus();
  await ui.keyboard.press('ArrowDown');
  await expect(nav(ui).getByRole('button', { name: 'Buscador' })).toBeFocused();
  await ui.keyboard.press('ArrowDown');
  await ui.keyboard.press('Enter');
  await expect(settings(ui).getByRole('heading', { level: 3, name: 'Aparência' })).toBeFocused();
});

test('FEAT-083 CA-04: com busca, a navegação mostra só as seções achadas', async ({
  glove: { ui },
}) => {
  await openSettings(ui);
  await search(ui).fill('limpar');
  await expect(nav(ui).locator('.settings-nav-sections button')).toHaveText([
    'Limpar dados de navegação',
    'Limpar ao sair',
  ]);
});
