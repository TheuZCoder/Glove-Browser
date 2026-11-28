import { expect, navigate, test } from './glove-app';

// FEAT-057: um script de outro site desenha texto num canvas, lê os pixels e cria um contexto
// de áudio fora do alto-falante. Duas técnicas: o Glove avisa e aprende o domínio.
const FINGERPRINTER = `(() => {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  context.fillText('Glove fingerprint', 2, 12);
  canvas.toDataURL();
  new OfflineAudioContext(1, 44100, 44100);
  window.fpRan = true;
})();`;

// FEAT-082: o WebGL só é vigiado quando a página cria o contexto. Este lê o nome da placa de
// vídeo de um contexto criado depois da sonda instalada, e também cria o áudio fora do alto-falante.
const GPU_FINGERPRINTER = `(() => {
  const gl = document.createElement('canvas').getContext('webgl');
  if (gl) gl.getParameter(0x9246);
  new OfflineAudioContext(1, 44100, 44100);
})();`;

const NEWS = (marker: string, script = 'fp.js') => `<title>${marker}</title><body>
  <script>
    const script = document.createElement('script');
    script.src = 'http://fp.test:' + location.port + '/${script}';
    script.onload = () => { document.title = '${marker}: carregou'; };
    script.onerror = () => { document.title = '${marker}: barrado'; };
    document.head.append(script);
  </script>
</body>`;

test.use({
  pages: {
    '/noticia': NEWS('Notícia'),
    '/outra': NEWS('Outra'),
    '/placa': NEWS('Placa', 'gpu.js'),
    '/fp.js': FINGERPRINTER,
    '/gpu.js': GPU_FINGERPRINTER,
  },
});

test('CA-01..CA-04: avisa do script que tira a digital, aprende o domínio e bloqueia', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/noticia', 'jornal.test'));
  await expect(ui.getByRole('tab', { name: 'Notícia: carregou' })).toBeVisible();

  await ui.locator('.protection-button').click();
  await expect(ui.getByRole('status').filter({ hasText: 'Fingerprinting' })).toContainText(
    'fp.test',
  );
  await ui.keyboard.press('Escape');

  await navigate(ui, server.url('/outra', 'jornal.test'));
  await expect(ui.getByRole('tab', { name: 'Outra: barrado' })).toBeVisible();

  // CA-04: a lista fica nas configurações, e desfazer solta o domínio.
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const settings = ui.getByRole('main', { name: 'Configurações' });
  const list = settings.getByRole('list', { name: 'Aprendidos pelo detector de fingerprinting' });
  await expect(list).toContainText('fp.test');
  await list.getByRole('button', { name: 'Deixar de bloquear fp.test' }).click();
  await expect(settings.getByText('Nenhum domínio aprendido ainda.')).toBeVisible();
});

// O Chromium não liga o WebGL na GPU emulada do Linux sem tela (llvmpipe); com o SwiftShader, liga.
test.describe('com WebGL por software', () => {
  test.use({ launchArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  test('FEAT-082: avisa do script que lê a placa de vídeo pelo WebGL', async ({
    glove: { ui },
    server,
  }) => {
    await navigate(ui, server.url('/placa', 'jornal.test'));
    await expect(ui.getByRole('tab', { name: 'Placa: carregou' })).toBeVisible();

    await ui.locator('.protection-button').click();
    await expect(ui.getByRole('status').filter({ hasText: 'Fingerprinting' })).toContainText(
      'fp.test',
    );
  });
});
