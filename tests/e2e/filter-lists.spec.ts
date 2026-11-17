import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './glove-app';

// FEAT-003, CA-07. A carga do motor (cache, embutidas ou download) é coberta por testes unitários.
test('o painel mostra a data das listas e deixa desligar a atualização automática', async ({
  glove: { ui, userDataDir },
}) => {
  const updates = ui.getByRole('switch', { name: 'Atualizar listas automaticamente' });
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });

  await ui.getByTitle('Painel de privacidade').click();
  await expect(ui.getByTestId('filter-lists')).toHaveText(/^Listas de \d{2}\/\d{2}\/\d{4}$/);
  await expect(updates).toHaveAttribute('aria-checked', 'true');

  await updates.click();
  await expect(updates).toHaveAttribute('aria-checked', 'false');
  await expect
    .poll(() => readFileSync(join(userDataDir, 'preferences.json'), 'utf8'))
    .toContain('"filterUpdatesEnabled": false');
});
