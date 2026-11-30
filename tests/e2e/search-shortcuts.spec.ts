import type { Page } from '@playwright/test';
import { expect, test } from './glove-app';

// FEAT-117. O atalho do usuário aponta para um servidor local (o termo vai depois do `#`, porque
// o servidor de teste só conhece caminhos exatos); o da Wikipédia só aparece na
// sugestão (a rede de fora não existe nos testes).
test.use({
  pages: {
    '/b': `<script>
      document.title = 'q:' + decodeURIComponent(location.hash.slice(1));
    </script>`,
  },
});

const addressBar = (ui: Page) => ui.getByRole('combobox', { name: 'Barra de endereço' });
const suggestions = (ui: Page) =>
  ui.getByRole('listbox', { name: 'Sugestões do histórico e dos favoritos' });

test('CA-01..CA-04: atalho pronto na sugestão; o criado nas configurações busca no site', async ({
  glove: { ui },
  server,
}) => {
  // CA-01: o atalho do Glove aparece primeiro, antes de Enter.
  await addressBar(ui).fill('w gato');
  await expect(suggestions(ui).getByRole('option').first()).toContainText(
    'Buscar “gato” em Wikipédia',
  );
  await addressBar(ui).press('Escape');

  // CA-03: criar um atalho nas configurações.
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const form = ui.getByRole('form', { name: 'Novo atalho de busca' });
  await form.getByLabel('Palavra').fill('bb');
  await form.getByLabel('Nome do site').fill('Busca local');
  await form.getByLabel(/^Endereço da busca/).fill(`${server.url('/b', 'busca.test')}#%s`);
  await form.getByRole('button', { name: 'Adicionar atalho' }).click();
  await expect(ui.getByText('Atalhos de busca salvos.')).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Apagar o atalho bb' })).toBeVisible();

  // CA-04: endereço sem %s é recusado, com o motivo.
  await form.getByLabel('Palavra').fill('ruim');
  await form.getByLabel('Nome do site').fill('Ruim');
  await form.getByLabel(/^Endereço da busca/).fill('https://ruim.example/');
  await form.getByRole('button', { name: 'Adicionar atalho' }).click();
  await expect(ui.getByText(/endereço http\(s\) com %s/)).toBeVisible();
  await ui.keyboard.press('Escape');

  // CA-02: "bb gato preto" vai direto ao site, com o termo inteiro.
  await addressBar(ui).fill('bb gato preto');
  await expect(suggestions(ui).getByRole('option').first()).toContainText(
    'Buscar “gato preto” em Busca local',
  );
  await addressBar(ui).press('Enter');
  await expect(ui.getByRole('tab', { name: 'q:gato preto' })).toBeVisible({ timeout: 15_000 });
});
