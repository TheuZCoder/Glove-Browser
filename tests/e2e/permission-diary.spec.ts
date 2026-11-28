import type { Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-062. Como em media-capture.spec: a página liga câmera e microfone ao carregar, com os
// dispositivos falsos do Chromium, em 127.0.0.1 (contexto seguro).
test.use({
  launchArgs: ['--use-fake-device-for-media-stream'],
  pages: {
    '/': '<title>Inicio</title><body>sem câmera</body>',
    '/chamada': `<title>esperando</title><body><script>
      navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(
        () => { document.title = 'capturando'; },
        (error) => { document.title = 'negado:' + error.name; },
      );
    </script></body>`,
  },
});

const diary = (ui: Page) => ui.getByRole('region', { name: 'Diário de permissões' });

/** Abre as configurações de novo: a seção lê o diário ao aparecer. */
async function openDiary(ui: Page) {
  if (await ui.getByRole('main', { name: 'Configurações' }).isVisible()) {
    await ui.keyboard.press('Escape');
  }
  await ui.getByRole('button', { name: 'Configurações' }).click();
  return diary(ui);
}

async function startCall(ui: Page, url: string) {
  await navigate(ui, url);
  await ui.getByRole('button', { name: 'Permitir desta vez' }).click();
  await expect(ui.getByRole('tab', { name: 'capturando' })).toBeVisible();
}

test('CA-01..CA-04: o uso aparece em andamento, ganha fim e duração, e sai com o histórico', async ({
  glove: { ui },
  server,
}) => {
  let section = await openDiary(ui);
  await expect(section.getByText('Nenhum uso nos últimos 30 dias.')).toBeVisible();

  await ui.keyboard.press('Escape');
  await startCall(ui, server.url('/chamada'));
  section = await openDiary(ui);
  const list = section.getByRole('list', { name: 'Diário de permissões' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list).toContainText(/Câmera: em uso desde \d{2}\/\d{2}/);
  await expect(list).toContainText(/Microfone: em uso desde/);

  await ui.keyboard.press('Escape');
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: 'Inicio' })).toBeVisible();
  await openDiary(ui);
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list).toContainText(
    /Câmera: \d{2}\/\d{2},? \d{2}:\d{2} até \d{2}:\d{2} \(menos de 1 min\)/,
  );
  await expect(list).not.toContainText('em uso');

  // CA-04: limpar o histórico apaga o diário.
  const clear = ui.getByRole('region', { name: 'Limpar dados de navegação' });
  await clear.getByRole('button', { name: 'Apagar dados' }).click();
  await expect(clear.getByRole('status')).toHaveText('Dados apagados.');
  section = await openDiary(ui);
  await expect(section.getByText('Nenhum uso nos últimos 30 dias.')).toBeVisible();
});

test('CA-05: a janela privada não escreve no diário', async ({ glove: { app, ui }, server }) => {
  const privateUi = await openPrivateWindow(app, ui);
  await startCall(privateUi, server.url('/chamada'));
  await navigate(privateUi, server.url('/'));
  await expect(privateUi.getByRole('tab', { name: 'Inicio' })).toBeVisible();

  const section = await openDiary(ui);
  await expect(section.getByText('Nenhum uso nos últimos 30 dias.')).toBeVisible();
});
