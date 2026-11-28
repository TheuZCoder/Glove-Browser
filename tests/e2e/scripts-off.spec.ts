import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-093: com o JavaScript desligado no site, nem o script embutido nem o de fora rodam. O
// título só muda se algum script rodar.
const PAGE = `<title>Notícia</title><body>
  <script>document.title = 'Notícia: script embutido rodou';</script>
  <script src="/rodou.js"></script>
</body>`;

test.use({
  pages: {
    '/hoje': PAGE,
    '/rodou.js': "document.title += ' e o de fora também';",
  },
});

const chip = (ui: Page) => ui.getByRole('button', { name: /JavaScript deste site está desligado/ });

test('desligar o JavaScript no site para todo script, e o aviso liga de novo', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/hoje', 'jornal.test'));
  const ran = ui.getByRole('tab', { name: /script embutido rodou e o de fora também/ });
  await expect(ran).toBeVisible();

  await ui.locator('.protection-button').click();
  const toggle = ui.getByRole('switch', { name: 'JavaScript neste site' });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await ui.keyboard.press('Escape');

  // A página recarrega sem script nenhum: o título é o do HTML.
  await expect(ui.getByRole('tab', { name: /^Notícia/ })).toBeVisible();
  await expect(ui.getByRole('tab', { name: /rodou/ })).toHaveCount(0);
  await expect(chip(ui)).toBeVisible();

  // Vale nas próximas páginas do site, e fica na lista das configurações.
  await navigate(ui, server.url('/hoje', 'www.jornal.test'));
  await expect(chip(ui)).toBeVisible();
  await expect(ui.getByRole('tab', { name: /rodou/ })).toHaveCount(0);

  await chip(ui).click();
  await expect(ran).toBeVisible();
  await expect(chip(ui)).toHaveCount(0);
});
