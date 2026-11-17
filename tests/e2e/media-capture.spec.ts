import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-013. A página liga a câmera e o microfone ao carregar e mostra no título se conseguiu.
// `getUserMedia` só existe em contexto seguro, por isso as páginas ficam em 127.0.0.1; o
// Chromium usa dispositivos falsos, sem câmera de verdade na máquina de teste.
const capturePage = (constraints: string) => `<title>esperando</title><body><script>
  navigator.mediaDevices.getUserMedia(${constraints}).then(
    () => { document.title = 'capturando'; },
    (error) => { document.title = 'negado:' + error.name; },
  );
</script></body>`;

test.use({
  launchArgs: ['--use-fake-device-for-media-stream'],
  pages: {
    '/': '<title>Inicio</title><body>sem câmera</body>',
    '/chamada': capturePage('{ video: true, audio: true }'),
    '/radio': capturePage('{ audio: true }'),
  },
});

const toolbarIndicator = (ui: Page) => ui.getByTestId('media-capture-toolbar');
const tabIndicator = (ui: Page) => ui.getByTestId('media-capture-tab');

test('CA-01/CA-03: câmera e microfone liberados aparecem na barra e na aba até a página trocar', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/chamada'));
  await expect(ui.getByRole('alertdialog')).toBeVisible();
  // CA-02: pedir não basta; o ícone só aparece depois de o usuário liberar.
  await expect(toolbarIndicator(ui)).toBeHidden();

  await ui.getByRole('button', { name: 'Permitir desta vez' }).click();
  await expect(ui.getByRole('tab', { name: 'capturando' })).toBeVisible();
  await expect(
    ui.getByRole('img', { name: 'Câmera e microfone em uso nesta guia' }).first(),
  ).toBeVisible();
  await expect(toolbarIndicator(ui)).toBeVisible();
  await expect(tabIndicator(ui)).toBeVisible();

  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: 'Inicio' })).toBeVisible();
  await expect(toolbarIndicator(ui)).toBeHidden();
  await expect(tabIndicator(ui)).toBeHidden();
});

test('CA-04: o ícone segue a aba; numa aba sem captura, a barra fica limpa', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/radio'));
  await ui.getByRole('button', { name: 'Sempre neste site' }).click();
  await expect(ui.getByRole('img', { name: 'Microfone em uso nesta guia' }).first()).toBeVisible();

  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(toolbarIndicator(ui)).toBeHidden();
  // A aba em segundo plano continua marcada.
  await expect(tabIndicator(ui)).toHaveCount(1);

  // CA-05: com "sempre" salvo, não há diálogo, mas o ícone aparece do mesmo jeito.
  await navigate(ui, server.url('/radio'));
  await expect(ui.getByRole('alertdialog')).toBeHidden();
  await expect(toolbarIndicator(ui)).toBeVisible();
  await expect(tabIndicator(ui)).toHaveCount(2);
});

test('CA-02: negar não mostra ícone', async ({ glove: { ui }, server }) => {
  await navigate(ui, server.url('/chamada'));
  await ui.getByRole('button', { name: 'Bloquear' }).click();
  await expect(ui.getByRole('tab', { name: /negado:/ })).toBeVisible();
  await expect(toolbarIndicator(ui)).toBeHidden();
  await expect(tabIndicator(ui)).toBeHidden();
});
