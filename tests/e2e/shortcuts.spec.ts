import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-087: Ctrl+1..9 e o Esc que só para o carregamento.

test.use({
  pages: {
    '/a': '<title>A</title>a',
    '/b': '<title>B</title>b',
    '/c': '<title>C</title>c',
    '/esc':
      '<title>Esc</title><script>addEventListener("keydown", (e) => { if (e.key === "Escape") document.title = "Esc recebido"; });</script>',
  },
});

test('Ctrl+1 vai à primeira aba e Ctrl+9 à última', async ({ glove: { app, ui }, server }) => {
  for (const [index, name] of ['a', 'b', 'c'].entries()) {
    if (index > 0) {
      await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
      await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
    }
    await navigate(ui, server.url(`/${name}`));
    await expect(
      ui.getByRole('tab', { name: new RegExp(`^${name.toUpperCase()}$`) }),
    ).toBeVisible();
  }
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await pressInPage(app, '1', ['control']);
  await expect(ui.getByRole('tab', { name: /^A$/, selected: true })).toBeVisible();

  await pressInPage(app, '9', ['control']);
  await expect(ui.getByRole('tab', { name: /^C$/, selected: true })).toBeVisible();
});

test('com a página parada, o Esc vai para a página', async ({ glove: { app, ui }, server }) => {
  await navigate(ui, server.url('/esc'));
  await expect(ui.getByRole('tab', { name: /^Esc/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await pressInPage(app, 'Escape');

  await expect(ui.getByRole('tab', { name: /Esc recebido/ })).toBeVisible();
});

/** Tecla de verdade na página da frente: o atalho é lido no principal (`before-input-event`). */
async function pressInPage(
  app: ElectronApplication,
  keyCode: string,
  modifiers: 'control'[] = [],
): Promise<void> {
  await app.evaluate(
    ({ BrowserWindow }, { keyCode, modifiers }) => {
      const [window] = BrowserWindow.getAllWindows();
      const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
      page?.webContents.focus();
      page?.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
      page?.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    },
    { keyCode, modifiers },
  );
}
