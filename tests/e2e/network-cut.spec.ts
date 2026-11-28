import { expect, navigate, test } from './glove-app';

// FEAT-054: a página pergunta à rede a cada 200 ms e conta no título se conseguiu.
const CHATTY_PAGE = `<title>Abrindo</title><body>artigo<script>
  setInterval(async () => {
    try {
      await fetch('/ping?' + Date.now());
      document.title = 'Com rede';
    } catch {
      document.title = 'Sem rede';
    }
  }, 200);
</script></body>`;

test.use({
  pages: { '/leitor': CHATTY_PAGE },
});

test('cortar a rede deixa a página aberta sem falar com a rede, e a rede volta', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/leitor', 'artigo.test'));
  await expect(ui.getByRole('tab', { name: 'Com rede' })).toBeVisible();

  await ui.locator('.protection-button').click();
  await ui.getByRole('switch', { name: 'Cortar a rede desta aba' }).click();
  await ui.keyboard.press('Escape');
  await expect(ui.getByRole('tab', { name: 'Sem rede' })).toBeVisible();
  const chip = ui.getByRole('button', { name: /rede desta aba está cortada/ });
  await expect(chip).toBeVisible();

  await chip.click();
  await expect(chip).toBeHidden();
  await expect(ui.getByRole('tab', { name: 'Com rede' })).toBeVisible();
});
