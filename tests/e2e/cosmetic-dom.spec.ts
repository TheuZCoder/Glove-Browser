import { expect, navigate, test } from './glove-app';

// FEAT-145: o CSS cosmético por elemento (regras genéricas como `##.ad-slot`, da EasyList) chega
// depois que o elemento aparece no DOM. Dois caminhos: um bloco novo com o anúncio lá dentro, e
// um elemento que já existia e ganha a classe do anúncio (só o elemento é lido, não o que há
// dentro dele). A página anota no título se cada um ficou escondido. Depende das listas embutidas
// (`npm run filters:build`), como os outros testes do bloqueador.
test.use({
  pages: {
    '/portal': `<!doctype html><title>abrindo</title>
      <div id="existente">texto</div><main id="feed"></main>
      <script>
        addEventListener('load', () => {
          document.getElementById('feed').innerHTML =
            '<section class="bloco"><div><div id="novo" class="ad-slot">anúncio</div></div></section>';
          document.getElementById('existente').className = 'advertisement leaderboard';
          let tries = 0;
          const check = setInterval(() => {
            const shown = (id) => getComputedStyle(document.getElementById(id)).display !== 'none';
            const novo = shown('novo');
            const existente = shown('existente');
            if ((novo || existente) && ++tries < 100) return;
            clearInterval(check);
            document.title = 'novo:' + (novo ? 'visivel' : 'escondido')
              + '|existente:' + (existente ? 'visivel' : 'escondido');
          }, 50);
        });
      </script>`,
  },
});

test('CA-04: anúncio que aparece depois da carga some, num bloco novo ou por troca de classe', async ({
  glove: { ui },
  server,
}) => {
  await expect(ui.getByRole('button', { name: /^Proteção: Protegido/ })).toBeVisible({
    timeout: 45_000,
  });
  await navigate(ui, server.url('/portal', 'portal.test'));
  await expect(ui.getByRole('tab', { name: 'novo:escondido|existente:escondido' })).toBeVisible();
});
