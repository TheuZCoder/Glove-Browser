import { expect, navigate, test } from './glove-app';

// FEAT-056: dois sites com os mesmos rastreadores. O bloqueador cancela os pedidos antes de
// saírem, então o teste não depende de os domínios responderem.
const TRACKERS = [
  'https://www.google-analytics.com/analytics.js',
  'https://connect.facebook.net/en_US/fbevents.js',
];
const page = (title: string) =>
  `<title>${title}</title><body>${TRACKERS.map((url) => `<script src="${url}"></script>`).join('')}</body>`;

test.use({ pages: { '/noticia': page('Noticia'), '/produto': page('Produto') } });

test('cada página tem recibo, e quem segue entre sites aparece na página da semana', async ({
  glove: { ui },
  server,
}) => {
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  await navigate(ui, server.url('/noticia', 'jornal.test'));
  await expect(ui.getByTestId('blocked-badge')).toHaveText('2');
  await navigate(ui, server.url('/produto', 'loja.test'));
  await expect(ui.getByRole('tab', { name: 'Produto' })).toBeVisible();
  await expect(ui.getByTestId('blocked-badge')).toHaveText('2');

  await ui.locator('.protection-button').click();
  const receipt = ui.getByRole('region', { name: /Recibo desta página/ });
  await expect(receipt).toContainText('google-analytics.com');
  await expect(receipt).toContainText('facebook.net');

  await ui.getByRole('button', { name: 'Ver quem te segue entre sites' }).click();
  const list = ui.getByRole('list', { name: /Domínios barrados/ });
  const analytics = list.getByRole('listitem').filter({ hasText: 'google-analytics.com' });
  await expect(analytics).toContainText('em 2 sites');
  await expect(analytics).toContainText('loja.test, jornal.test');
});
