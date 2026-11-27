import type { ElectronApplication } from '@playwright/test';

/**
 * Espera a página cujo endereço termina em `path` receber eventos de entrada de verdade.
 *
 * Logo depois de carregar, a página já está visível e com foco, mas o Chromium ainda pode
 * descartar o que chega por `sendInputEvent`. Numa máquina lenta (no Windows, mais de um
 * segundo) o clique se perde e o teste falha sem motivo. Um `mouseMove` não muda nada nas
 * páginas de teste, então pode ser repetido até a página contar que recebeu um.
 */
export async function waitForPageInput(app: ElectronApplication, path: string): Promise<void> {
  await app.evaluate(async ({ webContents }, suffix) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
    if (!page) throw new Error(`Página ${suffix} não encontrada.`);
    await page.executeJavaScript(`
      window.__gloveInputReady = false;
      addEventListener('mousemove', () => { window.__gloveInputReady = true; }, { once: true, capture: true });
    `);
    for (let attempt = 0; attempt < 100; attempt += 1) {
      page.sendInputEvent({ type: 'mouseMove', x: 1 + (attempt % 2), y: 1 });
      await new Promise((done) => setTimeout(done, 100));
      if (await page.executeJavaScript('window.__gloveInputReady === true')) return;
    }
    throw new Error(`A página ${suffix} não recebeu eventos de entrada em 10 s.`);
  }, path);
}

/** Clica de verdade num ponto da página cujo endereço termina em `path`. */
export async function clickInPage(
  app: ElectronApplication,
  path: string,
  { x, y } = { x: 200, y: 200 },
): Promise<void> {
  await waitForPageInput(app, path);
  await app.evaluate(
    ({ webContents }, { suffix, point }) => {
      const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith(suffix));
      if (!page) throw new Error(`Página ${suffix} não encontrada.`);
      page.sendInputEvent({ type: 'mouseDown', ...point, button: 'left', clickCount: 1 });
      page.sendInputEvent({ type: 'mouseUp', ...point, button: 'left', clickCount: 1 });
    },
    { suffix: path, point: { x, y } },
  );
}
