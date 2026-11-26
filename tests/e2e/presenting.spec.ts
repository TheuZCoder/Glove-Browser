import { expect, navigate, test } from './glove-app';

// FEAT-061.
test.use({
  pages: {
    '/segredo': '<title>Consulta médica</title><body>consulta</body>',
    '/reuniao': '<title>Reunião</title><body>reunião</body>',
  },
});

test('CA-01..CA-04: com a tela compartilhada, só a aba ativa aparece e nada sugere o histórico', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/segredo', 'clinica.test'));
  await expect(ui.getByRole('tab', { name: 'Consulta médica' })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia' }).click();
  await expect(ui.getByRole('tab', { name: 'Nova guia', selected: true })).toBeVisible();
  await navigate(ui, server.url('/reuniao', 'reuniao.test'));
  await expect(ui.getByRole('tab', { name: 'Reunião' })).toBeVisible();

  // Alt+Shift+P, com o foco na página: o atalho é lido no principal.
  await app.evaluate(({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/reuniao'));
    page?.focus();
    page?.sendInputEvent({ type: 'keyDown', keyCode: 'P', modifiers: ['alt', 'shift'] });
    page?.sendInputEvent({ type: 'keyUp', keyCode: 'P', modifiers: ['alt', 'shift'] });
  });
  const button = ui.getByRole('button', { name: 'Modo tela compartilhada' });
  await expect(button).toHaveAttribute('aria-pressed', 'true');

  // CA-01: a outra aba não mostra título nem endereço.
  await expect(ui.getByRole('tab', { name: 'Consulta médica' })).toHaveCount(0);
  await expect(ui.getByRole('tab', { name: 'Aba' })).toBeVisible();

  // CA-02: a barra não sugere a página visitada.
  await ui.getByLabel('Barra de endereço').fill('consulta');
  await expect(ui.getByRole('option', { name: /Consulta médica/ })).toHaveCount(0);
  await ui.keyboard.press('Escape');

  // CA-03: o histórico fica escondido.
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(ui.getByRole('main', { name: 'Tela compartilhada' })).toBeVisible();
  await ui.getByRole('button', { name: 'Parar de esconder' }).click();

  // CA-04: desligado, tudo volta.
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(ui.getByRole('main', { name: 'Histórico' })).toBeVisible();
  await expect(ui.getByRole('tab', { name: 'Consulta médica' })).toBeVisible();
  await ui.keyboard.press('Escape');
  await ui.getByLabel('Barra de endereço').fill('consult');
  await expect(ui.getByRole('option', { name: /Consulta médica/ })).toBeVisible();
});
