import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-053: a página ocupa a CPU quase toda, mas continua respondendo (laços curtos).
const BUSY_PAGE = `<title>Minerador</title><body>trabalhando<script>
  const work = () => { const end = Date.now() + 90; while (Date.now() < end) {} setTimeout(work, 5); };
  work();
</script></body>`;

test.use({
  launchArgs: ['--glove-test-cpu-sample-ms=400'],
  pages: { '/minerador': BUSY_PAGE },
});

const chip = (ui: Page) => ui.getByRole('button', { name: /usou CPU demais/ });

test('o site que abusa da CPU fica mais lento, avisa e pode ser liberado', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/minerador', 'minerador.test'));
  await expect(ui.getByRole('tab', { name: 'Minerador' })).toBeVisible();

  await expect(chip(ui)).toBeVisible({ timeout: 15_000 });
  await chip(ui).click();
  await expect(chip(ui)).toBeHidden();

  await ui.getByRole('button', { name: 'Configurações' }).click();
  const settings = ui.getByRole('main', { name: 'Configurações' });
  const list = settings.getByRole('list', { name: 'Sites liberados do limite de CPU' });
  await expect(list).toContainText('minerador.test');
  await list.getByRole('button', { name: 'Limitar minerador.test de novo' }).click();
  await expect(settings.getByText(/^Nenhum site liberado\. Sites que usam CPU/)).toBeVisible();
});
