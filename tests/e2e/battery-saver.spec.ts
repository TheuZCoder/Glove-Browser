import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-080 (RF-RES-13). O teste faz o papel do sistema: emite os eventos `on-battery` e `on-ac`
// do `powerMonitor`. A dieta de página (FEAT-059), que só existe no Economia, mostra que o
// Equilíbrio passou a usar as regras dele: a página de mais de 3 MB para a fonte que pede depois.
const HEAVY_PAGE = `<title>Pesada</title><body>
  <script>
    const done = () => { document.title = 'Pesada: pronto'; };
    const font = () => new FontFace('Letra', 'url(/letra.woff2)').load().then(done, done);
    fetch('/dados.bin')
      .then((response) => response.arrayBuffer())
      .then(() => setTimeout(font, 500));
  </script>
</body>`;

test.use({
  pages: { '/pesada': HEAVY_PAGE, '/dados.bin': 'x'.repeat(4 * 1024 * 1024), '/letra.woff2': 'x' },
});

const power = (app: ElectronApplication, event: 'on-battery' | 'on-ac') =>
  app.evaluate(({ powerMonitor }, name) => powerMonitor.emit(name), event);
const notice = (ui: Page) => ui.getByTestId('battery-saving-now');
const chip = (ui: Page) => ui.getByRole('button', { name: /passou de 3 MB/ });

test('CA-01 a CA-03: na bateria, o Equilíbrio usa as regras do Economia, e volta na tomada', async ({
  glove: { app, ui },
  server,
}) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const saver = ui.getByRole('switch', { name: 'Economizar na bateria' });
  await expect(saver).toBeChecked();
  await expect(notice(ui)).toHaveCount(0);

  await power(app, 'on-battery');
  await expect(notice(ui)).toBeVisible();
  // Desligada, a bateria não muda nada; ligada de novo, vale na hora.
  await saver.click();
  await expect(notice(ui)).toHaveCount(0);
  await saver.click();
  await expect(notice(ui)).toBeVisible();
  await ui.keyboard.press('Escape');

  await navigate(ui, server.url('/pesada', 'jornal.test'));
  await expect(ui.getByRole('tab', { name: 'Pesada: pronto' })).toBeVisible();
  await expect(chip(ui)).toContainText('Dieta: 1 item parado');

  await power(app, 'on-ac');
  await navigate(ui, server.url('/pesada', 'outro.test'));
  await expect(ui.getByRole('tab', { name: 'Pesada: pronto' })).toBeVisible();
  await expect(chip(ui)).toHaveCount(0);
});
