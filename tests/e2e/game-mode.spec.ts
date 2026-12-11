import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-151. Sob o Playwright o Chromium não para a página congelada nem manda o evento `freeze`
// (ver tab-freeze.spec.ts); congelar as abas de fundo ao ligar está nos testes unitários de
// composition/game-mode.ts e na homologação. Aqui: o atalho, o botão e as duas janelas.
test.use({ pages: { '/jogo': '<title>Jogo</title><body>jogo</body>' } });

function pressGameModeShortcut(app: ElectronApplication): Promise<void> {
  return app.evaluate(({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/jogo'));
    page?.focus();
    page?.sendInputEvent({ type: 'keyDown', keyCode: 'G', modifiers: ['alt', 'shift'] });
    page?.sendInputEvent({ type: 'keyUp', keyCode: 'G', modifiers: ['alt', 'shift'] });
  });
}

test('CA-01/CA-03: Alt+Shift+G liga o modo jogo e o botão desliga', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/jogo'));
  await expect(ui.getByRole('tab', { name: /Jogo/ })).toBeVisible();
  const button = ui.getByRole('button', { name: 'Modo jogo' });
  await expect(button).toHaveAttribute('aria-pressed', 'false');

  await pressGameModeShortcut(app);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toContainText('Jogando');

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(button).not.toContainText('Jogando');
});
