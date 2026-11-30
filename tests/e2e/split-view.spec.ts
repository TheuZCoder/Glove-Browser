import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-123: Ctrl+clique numa aba põe as duas páginas lado a lado, com a divisória no meio.

test.use({
  pages: {
    '/um': '<title>Primeira</title>um',
    '/dois': '<title>Segunda</title>dois',
    '/tres': '<title>Terceira</title>tres',
  },
});

/** Largura de cada página nativa na janela, da esquerda para a direita. */
function pageWidths(app: ElectronApplication): Promise<number[]> {
  return app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    return (window?.contentView.children ?? [])
      .map((view) => view.getBounds())
      .sort((a, b) => a.x - b.x)
      .map((bounds) => bounds.width);
  });
}

test('Ctrl+clique divide a tela; as setas da divisória mudam as metades; outra aba desfaz', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Primeira/ })).toBeVisible();
  for (const [path, title] of [
    ['/dois', /^Segunda/],
    ['/tres', /^Terceira/],
  ] as const) {
    await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
    await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
    await navigate(ui, server.url(path));
    await expect(ui.getByRole('tab', { name: title })).toBeVisible();
  }

  // A Terceira está ativa: Ctrl+clique na Primeira põe as duas lado a lado.
  await ui.getByRole('tab', { name: /^Primeira/ }).click({ modifiers: ['Control'] });
  await expect.poll(() => visiblePageViews(app)).toBe(2);
  const divider = ui.getByRole('separator', { name: 'Divisória entre as duas abas' });
  await expect(divider).toBeVisible();
  await expect(divider).toHaveAttribute('aria-valuenow', '50');
  await expect(ui.getByRole('tab', { name: /^Primeira/ })).toHaveAccessibleDescription(
    /Na tela dividida/,
  );
  const [left = 0, right = 0] = await pageWidths(app);
  expect(Math.abs(left - right)).toBeLessThanOrEqual(1);

  // Pelo teclado: a seta para a direita aumenta a metade da esquerda.
  await divider.focus();
  await ui.keyboard.press('ArrowRight');
  await expect(divider).toHaveAttribute('aria-valuenow', '55');
  await expect
    .poll(async () => {
      const [wider = 0, narrower = 0] = await pageWidths(app);
      return wider > narrower;
    })
    .toBe(true);
  // Duplo clique volta ao meio.
  await divider.dblclick();
  await expect(divider).toHaveAttribute('aria-valuenow', '50');

  // Arrastando: o principal segue o cursor da tela, aqui posto a 30% da área das páginas.
  await app.evaluate(({ BrowserWindow, screen }) => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return;
    const content = window.getContentBounds();
    screen.getCursorScreenPoint = () => ({
      x: content.x + Math.round(content.width * 0.3),
      y: content.y + 300,
    });
  });
  const box = await divider.boundingBox();
  if (!box) throw new Error('divisória sem posição');
  await ui.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await ui.mouse.down();
  await expect(divider).toHaveAttribute('aria-valuenow', '30');
  await ui.mouse.up();
  await expect
    .poll(async () => {
      const [narrower = 0, wider = 0] = await pageWidths(app);
      return narrower < wider;
    })
    .toBe(true);

  // Ativar uma aba fora da divisão desfaz a tela dividida.
  await ui.getByRole('tab', { name: /^Segunda/ }).click();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await expect(divider).toHaveCount(0);
});
