import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

/** Ctrl+Shift+A com o foco na página, como o usuário faria. */
async function pressShortcutInPage(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    const modifiers: ('control' | 'shift')[] = ['control', 'shift'];
    page?.webContents.focus();
    page?.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers });
    page?.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers });
  });
}

// FEAT-106: Ctrl+Shift+A abre a busca nas abas desta janela; o texto filtra pelo título e pelo
// endereço, as setas escolhem e Enter vai para a aba.
test.use({
  pages: {
    '/receita': '<title>Receita de bolo</title>bolo',
    '/noticia': '<title>Notícias do dia</title>noticias',
  },
});

test('CA-01..CA-03: acha a aba pelo título, sem acento, e Enter vai para ela', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/receita'));
  await expect(ui.getByRole('tab', { name: /Receita/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/noticia'));
  await expect(ui.getByRole('tab', { name: /Notícias/, selected: true })).toBeVisible();

  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await pressShortcutInPage(app);
  const input = ui.getByRole('combobox', { name: 'Título ou endereço da aba' });
  await expect(input).toBeFocused();
  await expect(ui.getByRole('option')).toHaveCount(2);

  await input.fill('RECEITA');
  await expect(ui.getByRole('option')).toHaveCount(1);
  await input.press('ArrowDown');
  await expect(ui.getByRole('option', { name: /Receita de bolo/, selected: true })).toBeVisible();
  await input.press('Enter');

  await expect(ui.getByRole('tab', { name: /Receita/, selected: true })).toBeVisible();
  await expect(ui.getByRole('dialog', { name: 'Buscar nas abas' })).toBeHidden();
});

test('CA-04: o botão da barra abre a busca, e fechar uma aba pela lista a tira da faixa', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/receita'));
  await expect(ui.getByRole('tab', { name: /Receita/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/noticia'));
  await expect(ui.getByRole('tab', { name: /Notícias/ })).toBeVisible();

  await ui.getByRole('button', { name: 'Buscar nas abas (Ctrl+Shift+A)' }).click();
  // O X é só do mouse (FEAT-130): fora da árvore de acessibilidade, achado pela dica.
  await ui.getByTitle('Fechar a aba Receita de bolo').click();
  await expect(ui.getByRole('tab', { name: /Receita/ })).toHaveCount(0);
  await expect(ui.getByRole('option')).toHaveCount(1);
  await ui.keyboard.press('Escape');
  await expect(ui.getByRole('dialog', { name: 'Buscar nas abas' })).toBeHidden();
});

test('FEAT-130 CA-02/CA-03: Delete fecha a aba escolhida e a escolha passa para a seguinte', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/receita'));
  await expect(ui.getByRole('tab', { name: /Receita/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/noticia'));
  await expect(ui.getByRole('tab', { name: /Notícias/ })).toBeVisible();

  await ui.getByRole('button', { name: 'Buscar nas abas (Ctrl+Shift+A)' }).click();
  const input = ui.getByRole('combobox', { name: 'Título ou endereço da aba' });
  // Sem aba escolhida, Delete é do campo: não fecha nada.
  await input.press('Delete');
  await expect(ui.getByRole('option')).toHaveCount(2);

  await input.press('ArrowDown');
  await expect(ui.getByRole('option', { name: /Receita/, selected: true })).toBeVisible();
  await input.press('Delete');
  await expect(ui.getByRole('tab', { name: /Receita/ })).toHaveCount(0);
  await expect(ui.getByRole('option')).toHaveCount(1);
  await expect(ui.getByRole('option', { name: /Notícias/, selected: true })).toBeVisible();
  await expect(input).toBeFocused();
});
