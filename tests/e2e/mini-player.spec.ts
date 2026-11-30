import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-125: o vídeo numa janelinha flutuante, sempre por cima (picture-in-picture do Chromium).
// O vídeo é desenhado num canvas, sem arquivo, e toca mudo, como o autoplay dos sites.
const VIDEO = `<title>Video</title><body><video id="video" muted autoplay width="480"
  disablePictureInPicture></video><script>
  const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
  const context = canvas.getContext('2d');
  let frame = 0;
  setInterval(() => {
    context.fillStyle = 'hsl(' + (frame++ % 360) + ' 70% 50%)';
    context.fillRect(0, 0, 320, 180);
  }, 50);
  document.getElementById('video').srcObject = canvas.captureStream(20);
</script></body>`;

test.use({
  pages: {
    '/video': VIDEO,
    // O vídeo incorporado, como o do YouTube num blog: num iframe de outro site.
    '/blog': `<title>Blog</title><body><p>Texto</p><iframe width="560" height="320"></iframe></body>`,
  },
});

/** O vídeo de alguma página está flutuando. */
function floating(app: ElectronApplication): Promise<boolean> {
  return app.evaluate(async ({ webContents }) => {
    const frames = webContents
      .getAllWebContents()
      .flatMap((contents) => contents.mainFrame.framesInSubtree);
    const answers = await Promise.all(
      frames.map((frame) =>
        frame.executeJavaScript('document.pictureInPictureElement !== null').catch(() => false),
      ),
    );
    return answers.includes(true);
  });
}

test('CA-01 e CA-02: o botão da barra aparece com vídeo tocando e põe o vídeo para flutuar', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/video'));
  const button = ui.getByRole('button', { name: 'Modo mini' });
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'false');

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => floating(app)).toBe(true);

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => floating(app)).toBe(false);
});

test('CA-03: sair da aba com o vídeo tocando abre o modo mini; voltar devolve o vídeo', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/video'));
  await expect(ui.getByRole('button', { name: 'Modo mini' })).toBeVisible();

  await ui.getByRole('button', { name: 'Nova guia' }).click();
  await expect.poll(() => floating(app)).toBe(true);

  await ui.getByRole('tab', { name: /Video/ }).click();
  await expect.poll(() => floating(app)).toBe(false);
  await expect(ui.getByRole('button', { name: 'Modo mini' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('CA-02: o vídeo incorporado de outro site também flutua', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/blog'));
  await expect(ui.getByRole('tab', { name: /Blog/ })).toBeVisible();
  await app.evaluate(
    ({ webContents }, src) => {
      const blog = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/blog'));
      void blog?.executeJavaScript(`document.querySelector('iframe').src = ${JSON.stringify(src)}`);
    },
    server.url('/video', 'videos.test'),
  );

  const button = ui.getByRole('button', { name: 'Modo mini' });
  await expect(button).toBeVisible();
  await button.click();
  await expect.poll(() => floating(app)).toBe(true);
});

test('CA-07: outro programa na frente (o jogo) põe o vídeo para flutuar; voltar devolve', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/video'));
  await expect(ui.getByRole('button', { name: 'Modo mini' })).toBeVisible();
  // O foco sai do Glove para outro programa, como ao clicar no jogo.
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.blur();
  });
  await expect.poll(() => floating(app)).toBe(true);
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.focus();
  });
  await expect.poll(() => floating(app)).toBe(false);
});
