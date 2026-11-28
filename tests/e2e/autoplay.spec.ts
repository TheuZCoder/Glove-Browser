import { expect, navigate, test } from './glove-app';

// FEAT-078 (RF-RES-12). A página tenta tocar som ao abrir; o título mostra se o Chromium deixou.
// O `AudioContext` segue a mesma regra de `<video autoplay>` e não precisa de arquivo de mídia.
test.use({
  pages: {
    '/sozinho': `<title>abrindo</title><button id="tocar">tocar</button><script>
      const audio = new AudioContext();
      const show = () => (document.title = 'som:' + audio.state);
      audio.onstatechange = show;
      show();
      document.getElementById('tocar').addEventListener('click', () => audio.resume());
    </script>`,
  },
});

test('CA-01 e CA-02: o som não começa sozinho, e começa depois do clique', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/sozinho'));
  await expect(ui.getByRole('tab', { name: 'som:suspended' })).toBeVisible();
  const page = () => app.windows().find((candidate) => candidate.url().endsWith('/sozinho'));
  await expect.poll(() => page() !== undefined).toBe(true);
  await page()?.locator('#tocar').click();
  await expect(ui.getByRole('tab', { name: 'som:running' })).toBeVisible();
});
