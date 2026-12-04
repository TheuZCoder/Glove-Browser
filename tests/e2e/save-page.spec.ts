import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-091: Ctrl+S salva a página pelo gerenciador de downloads. O Ctrl+P abre o diálogo do
// sistema, que o Playwright não alcança; a ação é coberta em `page-output.test.ts`.

test.use({ pages: { '/artigo': '<title>Artigo</title><p>texto para guardar</p>' } });

async function pressOnPage(app: ElectronApplication, keyCode: string): Promise<void> {
  await app.evaluate(({ BrowserWindow }, code) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    page?.webContents.sendInputEvent({ type: 'keyDown', keyCode: code, modifiers: ['control'] });
    page?.webContents.sendInputEvent({ type: 'keyUp', keyCode: code, modifiers: ['control'] });
  }, keyCode);
}

test('Ctrl+S salva a página na pasta de downloads', async ({ glove: { app, ui }, server }) => {
  const dir = mkdtempSync(join(tmpdir(), 'glove-save-page-'));
  try {
    await app.evaluate(({ app: electronApp }, path) => {
      electronApp.setPath('downloads', path);
    }, dir);
    // O "salvar como" é uma janela do sistema; o teste salva direto na pasta.
    await ui.getByRole('button', { name: 'Configurações' }).click();
    await ui.getByRole('switch', { name: 'Perguntar onde salvar cada arquivo' }).click();
    await ui.getByRole('button', { name: 'Fechar configurações' }).click();

    await navigate(ui, server.url('/artigo'));
    await expect(ui.getByRole('tab', { name: /^Artigo/ })).toBeVisible();
    await expect.poll(() => visiblePageViews(app)).toBe(1);
    await pressOnPage(app, 'S');

    await expect
      .poll(() => readdirSync(dir).filter((name) => !name.endsWith('.crdownload')), {
        timeout: 10_000,
      })
      .toHaveLength(1);
    const [saved] = readdirSync(dir);
    expect(readFileSync(join(dir, saved ?? ''), 'utf8')).toContain('texto para guardar');
    // A aba continua na página: salvar não navega.
    await expect(ui.getByRole('tab', { name: /^Artigo/, selected: true })).toBeVisible();
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
