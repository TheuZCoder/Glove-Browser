import { expect, navigate, test } from './glove-app';

// FEAT-001: as requisições abaixo são canceladas pelo bloqueador antes de sair para a rede,
// então o teste não depende de os domínios responderem. Depende só de as listas carregarem.
const ADS = [
  'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
  'https://c.amazon-adsystem.com/aax2/apstag.js',
  'https://static.doubleclick.net/instream/ad_status.js',
];
const TRACKERS = [
  'https://www.google-analytics.com/analytics.js',
  'https://connect.facebook.net/en_US/fbevents.js',
];
const scripts = (urls: string[]) => urls.map((url) => `<script src="${url}"></script>`).join('');

test.use({
  pages: {
    '/anuncios': `<title>Com anuncios</title><body>${scripts([...ADS, ...TRACKERS])}<a href="#ancora">ancora</a></body>`,
    '/limpa': '<title>Limpa</title><body>sem anuncios</body>',
  },
});

test('CA-01/CA-06: o botão mostra o total e o painel separa anúncios e rastreadores', async ({
  glove: { ui },
  server,
}) => {
  // O rótulo some em janelas estreitas (o runner Windows tem tela 1024x768); o nome acessível
  // do botão sempre traz o estado.
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  await navigate(ui, server.url('/anuncios'));

  await expect(ui.getByTestId('blocked-badge')).toHaveText('5');
  await ui.getByTitle('Painel de privacidade').click();
  await expect(ui.getByTestId('blocked-ads')).toHaveText('3');
  await expect(ui.getByTestId('blocked-trackers')).toHaveText('2');
  await ui.keyboard.press('Escape');

  // CA-02: outra página zera o contador.
  await navigate(ui, server.url('/limpa'));
  await expect(ui.getByRole('tab', { name: /Limpa/ })).toBeVisible();
  await expect(ui.getByTestId('blocked-badge')).toBeHidden();
});
