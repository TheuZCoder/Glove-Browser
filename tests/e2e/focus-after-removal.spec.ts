import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-134 (RNF-A11Y-01, WCAG 2.4.3): apagar ou abrir uma linha que sai da lista não joga o foco
// do teclado para o começo da página. Títulos sem letras de "Fechar" e "Nova guia".
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
    '/tres': '<title>Três</title><body>três</body>',
  },
});

/** Quem tem o foco na UI: o nome acessível do botão ou o texto do aviso. */
const focusedText = (ui: Page) =>
  ui.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return 'body';
    return active.getAttribute('aria-label') ?? active.textContent.trim();
  });

/** Enter como tecla de verdade no botão: o caminho de quem usa só o teclado. */
async function pressEnterOn(ui: Page, name: string | RegExp): Promise<void> {
  await ui.getByRole('button', { name, exact: typeof name === 'string' }).focus();
  await ui.keyboard.press('Enter');
}

test('CA-01..CA-03: no histórico, o foco vai para a linha seguinte, a anterior e o aviso', async ({
  glove: { ui },
  server,
}) => {
  for (const path of ['/um', '/dois', '/tres']) {
    await navigate(ui, server.url(path));
    await expect(ui.getByRole('tab', { selected: true })).toHaveAccessibleName(/^(Um|Dois|Três)/);
  }
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  const page = ui.getByRole('main', { name: 'Histórico' });
  await expect(page.getByRole('listitem')).toHaveCount(3);

  // A lista vem da mais nova para a mais velha: Três, Dois, Um. "Um" toma o lugar de "Dois".
  await pressEnterOn(ui, 'Remover Dois do histórico');
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect.poll(() => focusedText(ui)).toBe('Remover Um do histórico');

  // "Um" era a última: o foco sobe para a nova última.
  await ui.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect.poll(() => focusedText(ui)).toBe('Remover Três do histórico');

  // A lista esvazia: o foco vai para o aviso, que o leitor de tela lê.
  await ui.keyboard.press('Enter');
  await expect(page.getByText('Nenhuma página no histórico ainda.')).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Nenhuma página no histórico ainda.');
});

/** Ctrl+Shift+G como tecla de verdade na UI: o atalho é lido no principal. */
async function saveShortcut(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ webContents }) => {
    const ui = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/index.html'));
    if (!ui) throw new Error('UI não encontrada.');
    ui.focus();
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'G', modifiers: ['control', 'shift'] });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'G', modifiers: ['control', 'shift'] });
  });
}

test('CA-04: nas abas guardadas, abrir e apagar mantêm o foco na lista', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Um$/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(ui.getByRole('tab', { name: /^Dois$/ })).toBeVisible();

  await saveShortcut(app);
  const page = ui.getByRole('main', { name: 'Abas guardadas' });
  await expect(page.getByRole('listitem')).toHaveCount(2);

  // Abrir a primeira a tira da lista: o foco vai para o "abrir" da que tomou o lugar.
  const first = page.getByRole('listitem').first().getByRole('button').first();
  const firstName = await first.getAttribute('title');
  await first.focus();
  await ui.keyboard.press('Enter');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  const remaining = page.getByRole('listitem').getByRole('button').first();
  await expect(remaining).toBeFocused();
  expect(await remaining.getAttribute('title')).not.toBe(firstName);

  // Apagar a última: o foco vai para o aviso de lista vazia.
  await pressEnterOn(ui, /^Apagar .* da lista$/);
  await expect(page.getByText('Nenhuma aba guardada.')).toBeVisible();
  await expect.poll(() => focusedText(ui)).toBe('Nenhuma aba guardada.');
});
