import { expect, navigate, test } from './glove-app';

// FEAT-118 (RF-RES-19).
test.use({
  pages: {
    '/um': '<title>Pagina um</title><body>um</body>',
    '/dois': '<title>Pagina dois</title><body>dois</body>',
  },
});

const CHROME_HEIGHT = 108;

test('CA-01/CA-02/CA-03: a dica mostra título, site e memória, e "Suspender" libera a aba', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: 'Pagina um' })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: 'Nova guia', selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(ui.getByRole('tab', { name: 'Pagina dois', selected: true })).toBeVisible();

  const card = ui.getByTestId('tab-card');
  await ui.getByRole('tab', { name: 'Pagina um' }).hover();
  await expect(card).toContainText('Pagina um');
  await expect(card).toContainText('127.0.0.1');
  await expect(ui.getByTestId('tab-card-memory')).toHaveText(/^Este site(, em \d+ abas)?: \d+ MB$/);
  // Cabe na barra de ferramentas: não fica atrás da página.
  const box = await card.boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(CHROME_HEIGHT);

  await card.getByRole('button', { name: 'Suspender' }).click();
  await expect(card).toBeHidden();
  await expect(ui.getByRole('tab', { name: 'Pagina um' })).toHaveAttribute(
    'data-suspended',
    'true',
  );

  await ui.getByRole('tab', { name: 'Pagina dois' }).hover();
  await expect(card).toContainText('Pagina dois');
  // A aba em uso não suspende: acordaria na hora.
  await expect(card.getByRole('button', { name: 'Suspender' })).toHaveCount(0);

  await ui.getByRole('tab', { name: 'Pagina um' }).hover();
  await expect(ui.getByTestId('tab-card-memory')).toHaveText('Suspensa: não gasta memória');

  await ui.mouse.move(600, 400);
  await expect(card).toBeHidden();
});

test('CA-04: a dica abre com o foco na aba, é a descrição dela e fecha com Esc', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  const tab = ui.getByRole('tab', { name: 'Pagina um' });
  await expect(tab).toBeVisible();
  await tab.focus();
  await expect(ui.getByTestId('tab-card')).toContainText('Pagina um');
  await expect(tab).toHaveAttribute('aria-describedby', 'tab-card');
  await ui.keyboard.press('Escape');
  await expect(ui.getByTestId('tab-card')).toBeHidden();
  await expect(tab).not.toHaveAttribute('aria-describedby', 'tab-card');
});
