import type { Page } from '@playwright/test';
import { violations } from './axe-audit';
import { expect, navigate, test } from './glove-app';

// FEAT-154. Todo `*.test` aponta para o servidor local.
test.use({
  pages: {
    '/': '<title>Início</title><body>início</body>',
    '/fotos/gatos': '<title>Gatos pretos</title><body>gatos</body>',
  },
});

const addressBar = (ui: Page) => ui.getByRole('combobox', { name: 'Barra de endereço' });
const suggestions = (ui: Page) =>
  ui.getByRole('listbox', { name: 'Sugestões do histórico e dos favoritos' });

/** O pedaço selecionado do campo: o completado, que a próxima letra substitui. */
async function selectedText(ui: Page): Promise<string> {
  return addressBar(ui).evaluate((field) => {
    const input = field as HTMLInputElement;
    return input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0);
  });
}

/** Digita letra por letra, como uma pessoa (o `fill` cola o texto de uma vez). */
async function typeSlowly(ui: Page, text: string): Promise<void> {
  await addressBar(ui).click();
  await addressBar(ui).press('ControlOrMeta+A');
  await addressBar(ui).press('Delete');
  await addressBar(ui).pressSequentially(text, { delay: 30 });
}

test('CA-01..CA-05: completa o domínio visitado, com o resto selecionado', async ({
  glove: { ui },
  server,
}) => {
  const port = new URL(server.url('/')).port;
  await navigate(ui, server.url('/fotos/gatos', 'www.gatos.test'));
  await expect(ui.getByRole('tab', { name: /^Gatos pretos/ })).toBeVisible();

  // CA-01: só o domínio, sem www nem caminho, com o pedaço completado selecionado.
  await typeSlowly(ui, 'Gat');
  await expect(addressBar(ui)).toHaveValue(`Gatos.test:${port}`);
  expect(await selectedText(ui)).toBe(`os.test:${port}`);
  await expect(suggestions(ui).getByRole('option').first()).toContainText('Gatos pretos');

  // CA-02: a próxima letra escreve por cima e o completado continua.
  await addressBar(ui).press('o');
  await expect(addressBar(ui)).toHaveValue(`Gatos.test:${port}`);
  expect(await selectedText(ui)).toBe(`s.test:${port}`);

  // CA-03: Backspace apaga só o completado; a busca por "Gato" fica possível.
  await addressBar(ui).press('Backspace');
  await expect(addressBar(ui)).toHaveValue('Gato');
  await ui.waitForTimeout(300);
  await expect(addressBar(ui)).toHaveValue('Gato');

  // CA-04: seta para a direita aceita e deixa continuar digitando no fim.
  await addressBar(ui).press('s');
  await expect(addressBar(ui)).toHaveValue(`Gatos.test:${port}`);
  await addressBar(ui).press('ArrowRight');
  await addressBar(ui).press('/');
  await expect(addressBar(ui)).toHaveValue(`Gatos.test:${port}/`);

  // CA-05: Enter abre o domínio completado, não uma busca.
  await typeSlowly(ui, 'www.ga');
  await expect(addressBar(ui)).toHaveValue(`www.gatos.test:${port}`);
  await addressBar(ui).press('Enter');
  await expect(addressBar(ui)).toHaveValue(new RegExp(`^https?://www\\.gatos\\.test:${port}/$`));
  await expect(addressBar(ui)).not.toHaveValue(/duckduckgo/);
});

test('CA-06: texto com espaço é busca e não completa', async ({ glove: { ui }, server }) => {
  await navigate(ui, server.url('/', 'gatos.test'));
  await expect(ui.getByRole('tab', { name: /^Início/ })).toBeVisible();

  await typeSlowly(ui, 'gatos test');
  await expect(suggestions(ui)).toBeVisible();
  await ui.waitForTimeout(300);
  await expect(addressBar(ui)).toHaveValue('gatos test');
  expect(await violations(ui)).toEqual([]);
});
