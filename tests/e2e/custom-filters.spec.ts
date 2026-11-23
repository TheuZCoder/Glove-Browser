import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-032 (RF-ADB-07): a página tenta buscar um endereço do próprio site; uma regra do
// usuário corta o pedido antes de ele sair.
test.use({
  pages: {
    '/pagina': `<title>esperando</title><script>
      fetch('/dado-de-teste').then(
        () => { document.title = 'passou'; },
        () => { document.title = 'bloqueada'; },
      );
    </script>`,
    '/dado-de-teste': 'ok',
  },
});

const settings = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });
const rules = (ui: Page) => settings(ui).getByRole('textbox', { name: 'Minhas regras' });

test('uma regra do usuário bloqueia; regra inválida e lista em HTTP são recusadas', async ({
  glove: { ui },
  server,
}) => {
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  await navigate(ui, server.url('/pagina'));
  await expect(ui.getByRole('tab', { name: 'passou' })).toBeVisible();

  await ui.getByRole('button', { name: 'Configurações' }).click();
  await rules(ui).fill('||127.0.0.1^\nisso [não] é ||| regra$$$,,,');
  await settings(ui).getByRole('button', { name: 'Salvar regras' }).click();
  await expect(settings(ui).getByText(/Regra que o bloqueador não entende: isso/)).toBeVisible();

  await rules(ui).fill('! minha regra\n/dado-de-teste');
  await settings(ui).getByRole('button', { name: 'Salvar regras' }).click();
  await expect(settings(ui).getByText('1 regra em uso.')).toBeVisible();

  await settings(ui)
    .getByRole('textbox', { name: 'Endereço da lista (https)' })
    .fill(server.url('/lista'));
  await settings(ui).getByRole('button', { name: 'Adicionar lista' }).click();
  await expect(settings(ui).getByText('Use um endereço https:// da lista.')).toBeVisible();

  await ui.keyboard.press('Escape');
  await ui.getByRole('button', { name: 'Recarregar' }).click();
  await expect(ui.getByRole('tab', { name: 'bloqueada' })).toBeVisible();
});
