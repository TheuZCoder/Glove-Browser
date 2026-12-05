import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-110: Ctrl+Shift+S captura a área visível e o PNG vai para a pasta de downloads.
test.use({
  pages: {
    '/foto': '<title>Foto</title><body style="background:#3366ff;height:3000px">capture</body>',
  },
});

let downloadsDir: string;

test.beforeEach(async ({ glove: { app, ui } }) => {
  downloadsDir = mkdtempSync(join(tmpdir(), 'glove-capture-'));
  await app.evaluate(({ app: electronApp }, dir) => {
    electronApp.setPath('downloads', dir);
  }, downloadsDir);
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await ui.getByRole('switch', { name: 'Perguntar onde salvar cada arquivo' }).click();
  await expect(
    ui.getByRole('switch', { name: 'Perguntar onde salvar cada arquivo' }),
  ).not.toBeChecked();
  await ui.getByRole('button', { name: 'Fechar configurações' }).click();
});

test.afterEach(() => {
  rmSync(downloadsDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** Ctrl+Shift+S de verdade na página da frente: o atalho é lido no principal. */
function pressCapture(app: ElectronApplication): Promise<void> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    page?.webContents.focus();
    const modifiers: ('control' | 'shift')[] = ['control', 'shift'];
    page?.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'S', modifiers });
    page?.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'S', modifiers });
  });
}

test('CA-01/CA-03: Ctrl+Shift+S salva um PNG da área visível com o site e a hora', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/foto', 'fotos.test'));
  await expect(ui.getByRole('tab', { name: /^Foto/ })).toBeVisible();

  await pressCapture(app);

  await expect
    .poll(() => readdirSync(downloadsDir).filter((name) => !name.endsWith('.crdownload')))
    .toEqual([
      expect.stringMatching(/^Captura fotos\.test \d{4}-\d{2}-\d{2} \d{2}\.\d{2}\.\d{2}\.png$/),
    ]);
  const [file = ''] = readdirSync(downloadsDir);
  const png = readFileSync(join(downloadsDir, file));
  expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
  // A área visível, não a página de 3000 px.
  expect(png.readUInt32BE(20)).toBeLessThan(3000);
  // A aba continua na página.
  await expect(ui.getByRole('tab', { name: /^Foto/ })).toBeVisible();
});
