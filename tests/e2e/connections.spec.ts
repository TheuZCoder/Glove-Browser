import { expect, test } from './glove-app';

// FEAT-051: o painel mostra os pedidos do próprio navegador, e destaca o que está fora do ADR-0005.
test('um pedido do navegador fora da lista aparece em destaque', async ({
  glove: { app, ui },
  server,
}) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await ui
    .getByRole('main', { name: 'Configurações' })
    .getByRole('button', { name: 'O que o Glove enviou' })
    .click();
  const page = ui.getByRole('main', { name: 'O que o Glove enviou' });
  await expect(page).toBeVisible();
  await expect(page).toContainText('DNS do sistema');

  // Um `fetch` no processo principal faz o papel de um pedido que ninguém esperava.
  const address = server.url('/?segredo=1');
  await app.evaluate(async (_electron, url) => {
    await fetch(url);
  }, address);

  const row = page.getByRole('row', { name: /Fora da lista permitida/ });
  await expect(row).toContainText(server.url('/'));
  await expect(row).not.toContainText('segredo');
  await expect(page.getByRole('alert')).toContainText('fora da lista');

  await ui.keyboard.press('Escape');
  await expect(page).toBeHidden();
});
