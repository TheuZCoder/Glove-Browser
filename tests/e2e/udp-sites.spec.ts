import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-163: o WebRTC só usa UDP fora de um proxy nos sites da lista, e só na janela normal.
// A política de cada aba é lida no processo principal, pelo endereço da página.
test.use({ pages: { '/chamada': '<title>Chamada</title><body>chamada</body>' } });

function policyOf(app: ElectronApplication, host: string) {
  return app.evaluate(({ webContents }, wanted) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().includes(wanted));
    return page?.getWebRTCIPHandlingPolicy() ?? 'sem aba';
  }, host);
}

const udpSwitch = (ui: Page) => ui.getByRole('switch', { name: 'Chamadas e jogos na nuvem' });

test('CA-01..04: o escudo libera UDP no site e as configurações tiram da lista', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/chamada', 'chamada.test'));
  // CA-01: por padrão, só por proxy (RF-PRV-04).
  await expect.poll(() => policyOf(app, 'chamada.test')).toBe('disable_non_proxied_udp');

  // CA-02: ligar no escudo vale na hora para a aba aberta.
  await ui.locator('.protection-button').click();
  await expect(udpSwitch(ui)).not.toBeChecked();
  await udpSwitch(ui).click();
  await expect(udpSwitch(ui)).toBeChecked();
  await ui.keyboard.press('Escape');
  await expect.poll(() => policyOf(app, 'chamada.test')).toBe('default_public_interface_only');

  // CA-03: outro site continua só por proxy.
  await navigate(ui, server.url('/chamada', 'outro.test'));
  await expect.poll(() => policyOf(app, 'outro.test')).toBe('disable_non_proxied_udp');

  // CA-04: tirar o site nas configurações volta ao padrão.
  await navigate(ui, server.url('/chamada', 'chamada.test'));
  await expect.poll(() => policyOf(app, 'chamada.test')).toBe('default_public_interface_only');
  await ui
    .getByRole('button', { name: /Configurações/ })
    .first()
    .click();
  await ui.getByRole('button', { name: 'Tirar chamada.test da lista' }).click();
  await expect(ui.getByText(/Nenhum site\. Voz, vídeo e jogo/)).toBeVisible();
  await expect.poll(() => policyOf(app, 'chamada.test')).toBe('disable_non_proxied_udp');
});

test('CA-05: a janela privada não oferece nem aplica a lista', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/chamada', 'chamada.test'));
  await ui.locator('.protection-button').click();
  await udpSwitch(ui).click();
  await expect(udpSwitch(ui)).toBeChecked();
  await ui.keyboard.press('Escape');
  await expect.poll(() => policyOf(app, 'chamada.test')).toBe('default_public_interface_only');

  const privateUi = await openPrivateWindow(app, ui);
  await navigate(privateUi, server.url('/chamada', 'chamada.test'));
  await privateUi.locator('.protection-button').click();
  await expect(udpSwitch(privateUi)).toHaveCount(0);
  // As duas abas do mesmo site: a normal com UDP, a privada estrita.
  await expect
    .poll(() =>
      app.evaluate(({ webContents }) =>
        webContents
          .getAllWebContents()
          .filter((c) => c.getURL().includes('chamada.test'))
          .map((c) => c.getWebRTCIPHandlingPolicy())
          .sort(),
      ),
    )
    .toEqual(['default_public_interface_only', 'disable_non_proxied_udp']);
});
