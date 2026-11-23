import { expect, test } from './glove-app';

// FEAT-028: os avisos de licença ficam a dois cliques, nas configurações.
test('as configurações abrem os avisos de licença e voltam com Esc', async ({ glove: { ui } }) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await ui
    .getByRole('main', { name: 'Configurações' })
    .getByRole('button', { name: 'Avisos de licença de terceiros' })
    .click();

  const page = ui.getByRole('main', { name: 'Avisos de licença de terceiros' });
  const notices = page.getByLabel('Avisos de licença de terceiros', { exact: true });
  await expect(notices).toContainText('Electron');
  await expect(notices).toContainText('LICENSES.chromium.html');
  await expect(notices).toContainText('@ghostery/adblocker-electron');
  await expect(notices).toContainText('Mozilla Public License Version 2.0');
  await expect(page).toContainText(/Glove Browser \d+\.\d+\.\d+/);

  await ui.keyboard.press('Escape');
  await expect(page).toBeHidden();
  await expect(ui.getByRole('main', { name: 'Configurações' })).toBeVisible();
});
