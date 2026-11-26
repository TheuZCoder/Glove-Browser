import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-060: a página do banco carrega um script de outro site; o título conta o que houve.
const page = (title: string) => `<title>${title}</title><body>
  <script>
    const script = document.createElement('script');
    script.src = 'http://terceiro.test:' + location.port + '/coisa.js';
    script.onload = () => { document.title = '${title}: carregou'; };
    script.onerror = () => { document.title = '${title}: barrado'; };
    document.head.append(script);
  </script>
</body>`;

test.use({
  pages: { '/conta': page('Conta'), '/extrato': page('Extrato'), '/coisa.js': 'window.x = 1;' },
});

const vaultChip = (ui: Page) => ui.getByRole('button', { name: /está em modo cofre/ });

test('CA-01..CA-04: no cofre, nada de terceiros, sem histórico e sem captura de tela', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/conta', 'banco.test'));
  await expect(ui.getByRole('tab', { name: 'Conta: carregou' })).toBeVisible();

  await ui.locator('.protection-button').click();
  await ui.getByRole('switch', { name: 'Modo cofre neste site' }).click();
  await ui.keyboard.press('Escape');
  // A página recarrega já no cofre.
  await expect(ui.getByRole('tab', { name: 'Conta: barrado' })).toBeVisible();
  await expect(vaultChip(ui)).toBeVisible();
  const isProtected = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().some((window) => window.isContentProtected()),
    );
  // O Linux não tem proteção contra captura de tela: lá a janela segue como está.
  const capturable = process.platform === 'linux';
  await expect.poll(isProtected).toBe(!capturable);

  // CA-03: o que se visita no cofre não entra no histórico.
  await navigate(ui, server.url('/extrato', 'banco.test'));
  await expect(ui.getByRole('tab', { name: 'Extrato: barrado' })).toBeVisible();
  await ui.getByRole('button', { name: 'Histórico', exact: true }).click();
  const history = ui.getByRole('main', { name: 'Histórico' });
  await expect(history.getByRole('button', { name: /^Conta: carregou/ })).toBeVisible();
  await expect(history.getByRole('button', { name: /^Extrato/ })).toHaveCount(0);
  await ui.keyboard.press('Escape');

  // CA-04: o aviso tira o site do cofre.
  await vaultChip(ui).click();
  await expect(ui.getByRole('tab', { name: 'Extrato: carregou' })).toBeVisible();
  await expect(vaultChip(ui)).toHaveCount(0);
  await expect.poll(isProtected).toBe(false);
});
