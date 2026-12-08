import type { Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, test } from './glove-app';

// FEAT-140 (RNF-A11Y-01, WCAG 2.4.3): nos favoritos, apagar, mover, renomear e confirmar pelo
// teclado não jogam o foco para o começo da página. Pastas com nomes sem letras de outros botões.
const FOLDERS = ['Um', 'Dois', 'Três', 'Quatro'];

/** Quem tem o foco na UI: o nome acessível do controle ou o texto do aviso. */
const focusedText = (ui: Page) =>
  ui.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return 'body';
    return active.getAttribute('aria-label') ?? active.textContent.trim();
  });

/** Enter como tecla de verdade no botão: o caminho de quem usa só o teclado. */
async function pressEnterOn(ui: Page, name: string): Promise<void> {
  await ui.getByRole('button', { name, exact: true }).focus();
  await ui.keyboard.press('Enter');
}

async function openWithFolders(ui: Page) {
  await ui.evaluate(async (titles) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    for (const title of titles) await glove.bookmarks.createFolder(null, title);
  }, FOLDERS);
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).click();
  const page = ui.getByRole('main', { name: 'Favoritos' });
  await expect(page.getByRole('listitem')).toHaveCount(FOLDERS.length);
  return page;
}

test('CA-01..CA-03: confirmar e cancelar o apagar de uma pasta mantêm o foco na lista', async ({
  glove: { ui },
}) => {
  const page = await openWithFolders(ui);

  // CA-01: a confirmação abre com o foco no lado seguro; cancelar devolve à lixeira.
  await pressEnterOn(ui, 'Apagar Dois');
  await expect.poll(() => focusedText(ui)).toBe('Cancelar');
  await ui.keyboard.press('Enter');
  await expect.poll(() => focusedText(ui)).toBe('Apagar Dois');

  // CA-02: confirmar tira a pasta; o foco vai para a lixeira da que tomou o lugar.
  await ui.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Apagar', exact: true }).focus();
  await ui.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(3);
  await expect.poll(() => focusedText(ui)).toBe('Apagar Três');

  // CA-03: mover tira a linha da pasta aberta; o foco vai para o "Mover" da que tomou o lugar.
  const move = page.getByRole('combobox', { name: 'Mover Três para' });
  await move.focus();
  await move.selectOption('Um');
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect.poll(() => focusedText(ui)).toBe('Mover Quatro para');
});

test('CA-04/CA-05: renomear e pasta nova devolvem o foco a quem abriu o campo', async ({
  glove: { ui },
}) => {
  const page = await openWithFolders(ui);

  // CA-04: salvar e cancelar o novo nome voltam ao lápis da linha.
  await pressEnterOn(ui, 'Renomear Dois');
  await expect(page.getByRole('textbox', { name: 'Novo nome' })).toBeFocused();
  await ui.keyboard.type(' e meio');
  await ui.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Abrir a pasta Dois e meio' })).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Renomear Dois e meio');
  await ui.keyboard.press('Enter');
  await pressEnterOn(ui, 'Cancelar');
  await expect.poll(() => focusedText(ui)).toBe('Renomear Dois e meio');

  // CA-05: criar e cancelar a pasta nova voltam a "Nova pasta".
  await pressEnterOn(ui, 'Nova pasta');
  await ui.keyboard.type('Cinco');
  await ui.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(5);
  await expect.poll(() => focusedText(ui)).toBe('Nova pasta');
  await ui.keyboard.press('Enter');
  await pressEnterOn(ui, 'Cancelar');
  await expect.poll(() => focusedText(ui)).toBe('Nova pasta');
});

test('CA-06: apagar a última pasta leva o foco ao aviso de pasta vazia', async ({
  glove: { ui },
}) => {
  const page = await openWithFolders(ui);
  for (const title of FOLDERS) {
    await pressEnterOn(ui, `Apagar ${title}`);
    await page.getByRole('button', { name: 'Apagar', exact: true }).focus();
    await ui.keyboard.press('Enter');
  }
  await expect(page.getByText('Esta pasta está vazia.')).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Esta pasta está vazia.');
});

// FEAT-143: abrir uma pasta ou subir pela seta não jogam o foco para o começo da página.
test('CA-07..CA-09 (FEAT-143): entrar numa pasta e subir mantêm o foco na lista', async ({
  glove: { ui },
}) => {
  // "Cinco" fica dentro de "Três", criada antes de a página ler a árvore.
  await ui.evaluate(async (titles) => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    for (const title of titles) await glove.bookmarks.createFolder(null, title);
    const tree = await glove.bookmarks.list();
    const tres = tree.ok ? tree.value.find((node) => node.title === 'Três') : undefined;
    if (!tres) throw new Error('Pasta Três não encontrada.');
    await glove.bookmarks.createFolder(tres.id, 'Cinco');
  }, FOLDERS);
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).click();
  const page = ui.getByRole('main', { name: 'Favoritos' });
  await expect(page.getByRole('listitem')).toHaveCount(FOLDERS.length);

  // CA-07: entrar numa pasta leva o foco à primeira linha dela.
  await pressEnterOn(ui, 'Abrir a pasta Três');
  await expect(page.getByRole('region', { name: 'Três' })).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Abrir a pasta Cinco');

  // CA-08: pasta vazia leva o foco ao aviso.
  await ui.keyboard.press('Enter');
  await expect(page.getByText('Esta pasta está vazia.')).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Esta pasta está vazia.');

  // CA-09: a seta continua lá ao subir um nível; ao chegar na raiz ela some e o foco vai para
  // a pasta de onde se veio.
  await pressEnterOn(ui, 'Voltar à pasta de cima');
  await expect(page.getByRole('region', { name: 'Três' })).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Voltar à pasta de cima');
  await ui.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Favoritos' })).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Abrir a pasta Três');
});
