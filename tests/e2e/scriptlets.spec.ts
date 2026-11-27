import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// BUG-004: no YouTube, a resposta do player com os anúncios vem num script logo no começo do
// HTML. O scriptlet que a corta precisa rodar antes dele, mesmo com CSP estrita e Trusted Types
// (como no YouTube). A página anota no título o que o primeiro script dela viu e se o
// elemento de anúncio ficou escondido pelo CSS do site.
const STRICT_POLICY = "script-src 'nonce-glove'; require-trusted-types-for 'script'";

test.use({
  pages: {
    '/watch': `<!doctype html><html><head>
      <meta http-equiv="Content-Security-Policy" content="${STRICT_POLICY}">
      <script nonce="glove">document.title = 'viu:' + String(window.gloveAdsOff);</script>
      </head><body><div id="ad" class="glove-caixa-teste">anúncio</div>
      <script nonce="glove">
        // O CSS do site chega por outro caminho; espera até 3 s por ele.
        let tries = 0;
        const check = setInterval(() => {
          const display = getComputedStyle(document.getElementById('ad')).display;
          if (display !== 'none' && ++tries < 60) return;
          clearInterval(check);
          document.title += '|ad:' + display;
        }, 50);
      </script></body></html>`,
  },
});

const settings = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });

test('o scriptlet roda antes do primeiro script da página e o CSS do site esconde o anúncio', async ({
  glove: { ui },
  server,
}) => {
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await settings(ui)
    .getByRole('textbox', { name: 'Minhas regras' })
    .fill('video.test##+js(set, gloveAdsOff, true)\nvideo.test##.glove-caixa-teste');
  await settings(ui).getByRole('button', { name: 'Salvar regras' }).click();
  await expect(settings(ui).getByText('2 regras em uso.')).toBeVisible();
  await ui.keyboard.press('Escape');

  await navigate(ui, server.url('/watch', 'video.test'));
  await expect(ui.getByRole('tab', { name: 'viu:true|ad:none' })).toBeVisible();

  // Em outro site a regra não vale.
  await navigate(ui, server.url('/watch', 'outro.test'));
  await expect(ui.getByRole('tab', { name: 'viu:undefined|ad:block' })).toBeVisible();
});
