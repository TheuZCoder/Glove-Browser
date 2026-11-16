import { expect, navigate, test, visiblePageViews } from './glove-app';

// BUG-001: painéis, avisos e erros precisam aparecer mesmo com uma página aberta.

test('abrir o painel de proteção tira a página da frente e mostra a foto dela', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: /Inicio/ })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(1);

  await ui.getByTitle('Painel de privacidade').click();
  await expect(ui.getByText('Proteção Glove')).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(0);
  await expect(ui.locator('img.page-snapshot')).toBeVisible();

  await ui.keyboard.press('Escape');
  await expect(ui.getByText('Proteção Glove')).toBeHidden();
  await expect.poll(() => visiblePageViews(app)).toBe(1);
});

test('erro de carregamento mostra a página de erro do Glove no lugar da página', async ({
  glove: { app, ui },
}) => {
  // Porta 1 em loopback: conexão recusada na hora, sem depender de rede externa.
  await navigate(ui, 'http://127.0.0.1:1/');
  await expect(ui.getByText('Não foi possível abrir esta página')).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect.poll(() => visiblePageViews(app)).toBe(0);
});
