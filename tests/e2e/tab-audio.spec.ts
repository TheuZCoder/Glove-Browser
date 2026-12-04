import { expect, navigate, test } from './glove-app';

// FEAT-077 (RF-NAV-14). A página toca um tom depois de um clique, como um vídeo que o usuário
// pôs para tocar. O som é baixo e sai pela saída falsa do Chromium nos testes.
test.use({
  pages: {
    '/som': `<title>Som</title><button id="tocar">tocar</button><script>
      document.getElementById('tocar').addEventListener('click', () => {
        const audio = new AudioContext();
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        volume.gain.value = 0.05;
        tone.connect(volume).connect(audio.destination);
        tone.start();
      });
    </script>`,
  },
});

test('CA-01 a CA-03: a aba que toca som mostra o alto-falante, e o clique ou Ctrl+M silencia', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/som'));
  await expect(ui.getByRole('tab', { name: 'Som' })).toBeVisible();
  const soundPage = () => app.windows().find((candidate) => candidate.url().endsWith('/som'));
  await expect.poll(() => soundPage() !== undefined).toBe(true);
  await soundPage()?.locator('#tocar').click();

  const speaker = ui.getByTestId('tab-audio');
  await expect(speaker).toHaveAttribute('title', 'Silenciar Som (Ctrl+M)');
  // Alvo de clique de 24 px ou mais, como o botão de fechar ao lado (FEAT-127, WCAG 2.5.8).
  const speakerBox = await speaker.boundingBox();
  expect(speakerBox?.width).toBeGreaterThanOrEqual(24);
  expect(speakerBox?.height).toBeGreaterThanOrEqual(24);
  await expect(ui.getByRole('tab', { name: 'Som' })).toHaveAccessibleDescription('Tocando som');

  const mutedPages = () =>
    app.evaluate(
      ({ webContents }) =>
        webContents.getAllWebContents().filter((contents) => contents.isAudioMuted()).length,
    );
  await speaker.click();
  await expect(speaker).toHaveAttribute('title', 'Devolver o som de Som (Ctrl+M)');
  await expect.poll(mutedPages).toBe(1);

  // Ctrl+M na página, como uma tecla de verdade: o atalho é lido no processo principal.
  await app.evaluate(({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/som'));
    page?.focus();
    page?.sendInputEvent({ type: 'keyDown', keyCode: 'M', modifiers: ['control'] });
    page?.sendInputEvent({ type: 'keyUp', keyCode: 'M', modifiers: ['control'] });
  });
  await expect(speaker).toHaveAttribute('title', 'Silenciar Som (Ctrl+M)');
  await expect.poll(mutedPages).toBe(0);
});
