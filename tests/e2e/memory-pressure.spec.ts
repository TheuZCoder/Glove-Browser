import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-045. A opção de teste finge falta de memória e encurta os prazos para 300 ms. O perfil
// continua o padrão (30 min): só a pressão explica a suspensão.

test.use({
  launchArgs: ['--glove-test-memory-pressure-ms=300'],
  pages: {
    '/um': '<title>Pagina um</title><body>um</body>',
    '/dois': '<title>Pagina dois</title><body>dois</body>',
    '/tres': '<title>Pagina tres</title><body>tres</body>',
  },
});

const tab = (ui: Page, name: string) => ui.getByRole('tab', { name: new RegExp(name) });

async function openInNewTab(ui: Page, url: string): Promise<void> {
  await ui.getByRole('button', { name: 'Nova guia' }).click();
  await expect(ui.getByRole('tab', { name: /Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, url);
}

test('CA-02: sob pressão, as abas de fundo saem da mais antiga para a mais nova', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(tab(ui, 'Pagina um')).toBeVisible();
  await openInNewTab(ui, server.url('/dois'));
  await expect(tab(ui, 'Pagina dois')).toBeVisible();
  await openInNewTab(ui, server.url('/tres'));
  await expect(tab(ui, 'Pagina tres')).toBeVisible();

  await expect(tab(ui, 'Pagina um')).toHaveAttribute('data-suspended', 'true');
  await expect(tab(ui, 'Pagina dois')).toHaveAttribute('data-suspended', 'true');
  // A aba ativa nunca sai.
  await expect(tab(ui, 'Pagina tres')).toHaveAttribute('data-suspended', 'false');

  // Voltar à aba suspensa mostra a cópia leve (FEAT-052); recarregar traz a página.
  await tab(ui, 'Pagina um').click();
  await ui.getByRole('button', { name: 'Recarregar a página' }).first().click();
  await expect(tab(ui, 'Pagina um')).toHaveAttribute('data-suspended', 'false');
  await expect(ui.getByLabel('Barra de endereço')).toHaveValue(server.url('/um'));
});
