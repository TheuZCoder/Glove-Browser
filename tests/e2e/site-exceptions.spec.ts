import { activePage, expect, navigate, test } from './glove-app';

// FEAT-002. Os scripts são de domínios de anúncio e rastreio. Com a proteção, são cancelados;
// liberados, falham na resolução de nome (ver glove-app.ts), sem sair para a internet.
const BLOCKABLE = [
  'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
  'https://c.amazon-adsystem.com/aax2/apstag.js',
  'https://www.google-analytics.com/analytics.js',
];
const scripts = BLOCKABLE.map((url) => `<script src="${url}"></script>`).join('');

test.use({
  pages: { '/anuncios': `<title>Anuncios</title><body>${scripts}</body>` },
});

test('CA-01/02/03/05: liberar um site desliga o bloqueio só nele', async ({
  glove: { ui },
  server,
}) => {
  // O nome acessível do botão traz o estado mesmo quando o rótulo some (janela estreita).
  const status = (name: string) =>
    ui.getByRole('button', { name: new RegExp(`^Proteção: ${name}`) });
  const siteSwitch = ui.getByRole('switch', { name: 'Proteção neste site' });
  const pageSettled = async (blocked: number) => {
    await expect.poll(() => activePage(ui)).toEqual({ blocked, loading: false });
  };

  await expect(status('Protegido')).toBeVisible({ timeout: 45_000 });
  await navigate(ui, server.url('/anuncios', 'news.alpha.test'));
  await expect(ui.getByTestId('blocked-badge')).toHaveText('3');

  // CA-01: desligar no site recarrega a aba e nada é bloqueado.
  await ui.getByTitle('Painel de privacidade').click();
  await expect(siteSwitch).toHaveAttribute('aria-checked', 'true');
  await siteSwitch.click();
  await expect(siteSwitch).toHaveAttribute('aria-checked', 'false');
  await ui.keyboard.press('Escape');
  await expect(status('Liberado')).toBeVisible();
  await pageSettled(0);
  await expect(ui.getByTestId('blocked-badge')).toBeHidden();

  // CA-02: vale para outro subdomínio do mesmo site.
  await navigate(ui, server.url('/anuncios', 'shop.alpha.test'));
  await expect(ui.getByRole('tab', { name: /Anuncios/ })).toBeVisible();
  await pageSettled(0);
  await expect(status('Liberado')).toBeVisible();

  // CA-03: outro site continua protegido.
  await navigate(ui, server.url('/anuncios', 'beta.test'));
  await expect(status('Protegido')).toBeVisible();
  await expect(ui.getByTestId('blocked-badge')).toHaveText('3');

  // CA-05: religar volta a bloquear.
  await navigate(ui, server.url('/anuncios', 'news.alpha.test'));
  await expect(status('Liberado')).toBeVisible();
  await ui.getByTitle('Painel de privacidade').click();
  await siteSwitch.click();
  await ui.keyboard.press('Escape');
  await expect(status('Protegido')).toBeVisible();
  await expect(ui.getByTestId('blocked-badge')).toHaveText('3');
});

test('CA-06: sem página aberta, o interruptor do site não aparece', async ({ glove: { ui } }) => {
  await ui.getByTitle('Painel de privacidade').click();
  await expect(ui.getByRole('switch', { name: 'Bloqueio integrado' })).toBeVisible();
  await expect(ui.getByRole('switch', { name: 'Proteção neste site' })).toBeHidden();
});
