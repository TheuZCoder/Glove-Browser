import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-090: o menu da aba fixa a aba, que vai para a esquerda e não fecha com Ctrl+W.

test.use({
  pages: {
    '/um': '<title>Primeira</title>um',
    '/dois': '<title>Segunda</title>dois',
  },
});

/**
 * O menu nativo não aparece para o Playwright: troca o `popup` por um que guarda o menu, e
 * escolhe o item pelo texto, como o usuário faria.
 */
async function chooseFromTabMenu(app: ElectronApplication, label: string): Promise<string[]> {
  return app.evaluate((_electron, wanted) => {
    const holder = globalThis as { lastTabMenu?: Electron.Menu };
    const menu = holder.lastTabMenu;
    const labels = menu?.items.map((item) => item.label) ?? [];
    const item = menu?.items.find((candidate) => candidate.label === wanted);
    item?.click();
    return labels;
  }, label);
}

test('fixar pelo menu da aba: vai para a esquerda, só com o ícone, e Ctrl+W não fecha', async ({
  glove: { app, ui },
  server,
}) => {
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function (this: Electron.Menu) {
      (globalThis as { lastTabMenu?: Electron.Menu }).lastTabMenu = this;
    };
  });
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Primeira/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  // Só navega depois que a nova guia é a ativa; senão a navegação vai para a primeira aba.
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  const second = ui.getByRole('tab', { name: /^Segunda/ });
  await expect(second).toBeVisible();

  await second.click({ button: 'right' });
  await expect.poll(() => chooseFromTabMenu(app, 'Fixar aba')).toContain('Fixar aba');

  const tabs = ui.getByRole('tab');
  await expect(tabs.first()).toHaveAccessibleName(/^Segunda/);
  await expect(tabs.first()).toHaveAccessibleDescription(/Fixada/);
  await expect(ui.locator('.tab.pinned .close-tab')).toHaveCount(0);

  await tabs.first().click();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await pressCtrlW(app);
  await ui.waitForTimeout(300);
  await expect(tabs).toHaveCount(2);

  // A comum continua fechando com Ctrl+W.
  await tabs.last().click();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await pressCtrlW(app);
  await expect(tabs).toHaveCount(1);
});

async function pressCtrlW(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    // Como um Ctrl+W de verdade na página da aba ativa: o atalho é lido no principal.
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    const contents = page?.webContents;
    contents?.sendInputEvent({ type: 'keyDown', keyCode: 'W', modifiers: ['control'] });
    contents?.sendInputEvent({ type: 'keyUp', keyCode: 'W', modifiers: ['control'] });
  });
}
