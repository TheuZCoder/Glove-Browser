import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-022.
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
  },
});

/** Atalho de verdade na página da aba: o zoom é tratado no processo principal. */
async function press(app: ElectronApplication, path: string, keyCode: string): Promise<void> {
  await app.evaluate(
    ({ webContents }, { suffix, code }) => {
      const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
      if (!page) throw new Error(`Página ${suffix} não encontrada.`);
      page.focus();
      page.sendInputEvent({ type: 'keyDown', keyCode: code, modifiers: ['control'] });
      page.sendInputEvent({ type: 'keyUp', keyCode: code, modifiers: ['control'] });
    },
    { suffix: path, code: keyCode },
  );
}

function zoomOf(app: ElectronApplication, path: string): Promise<number> {
  return app.evaluate(({ webContents }, suffix) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
    return page?.getZoomFactor() ?? 0;
  }, path);
}

const badge = (ui: Page) => ui.getByRole('button', { name: /^Zoom de/ });

test('CA-01..CA-03: Ctrl+= e Ctrl+- mudam o zoom, o site lembra e o selo volta a 100%', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Um/ })).toBeVisible();
  await expect(badge(ui)).toBeHidden();

  // CA-01: dois passos para cima e um para baixo.
  await press(app, '/um', '=');
  await press(app, '/um', '=');
  await expect(badge(ui)).toHaveText('125%');
  await press(app, '/um', '-');
  await expect(badge(ui)).toHaveText('110%');
  expect(await zoomOf(app, '/um')).toBeCloseTo(1.1);

  // CA-02: outra página do mesmo site já abre com o zoom lembrado.
  await navigate(ui, server.url('/dois'));
  await expect(ui.getByRole('tab', { name: /^Dois/ })).toBeVisible();
  await expect(badge(ui)).toHaveText('110%');
  await expect.poll(() => zoomOf(app, '/dois')).toBeCloseTo(1.1);

  // CA-03: o selo volta a 100% e some.
  await badge(ui).click();
  await expect(badge(ui)).toBeHidden();
  await expect.poll(() => zoomOf(app, '/dois')).toBeCloseTo(1);

  // Ctrl+0 também volta ao normal.
  await press(app, '/dois', '=');
  await expect(badge(ui)).toHaveText('110%');
  await press(app, '/dois', '0');
  await expect(badge(ui)).toBeHidden();
});
