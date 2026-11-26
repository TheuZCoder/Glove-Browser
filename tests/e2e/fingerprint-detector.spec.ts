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

const NEWS = (marker: string) => `<title>${marker}</title><body>
  <script>
    const script = document.createElement('script');
    script.src = 'http://fp.test:' + location.port + '/fp.js';
    script.onload = () => { document.title = '${marker}: carregou'; };
    script.onerror = () => { document.title = '${marker}: barrado'; };
    document.head.append(script);
  </script>
</body>`;

test.use({
  pages: { '/noticia': NEWS('Notícia'), '/outra': NEWS('Outra'), '/fp.js': FINGERPRINTER },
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
