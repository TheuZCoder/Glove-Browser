import { expect, navigate, test } from './glove-app';

// FEAT-099. O corretor só existe no Windows e no macOS. No Linux (onde o E2E roda), a opção nem
// aparece, e ligá-la pelo IPC não liga nada: o Chromium baixaria dicionários do Google (RF-PRV-08).
test.use({ pages: { '/campo': '<title>Campo</title><body><textarea></textarea></body>' } });
// No Windows (CI) o corretor do sistema existe e a opção aparece: o caso daqui é só do Linux.
test.skip(process.platform !== 'linux', 'O corretor do sistema só falta no Linux.');

test('CA-03: no Linux, sem opção e sem corretor, mesmo pedindo pelo IPC', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/campo'));
  await expect(ui.getByRole('tab', { name: /Campo/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const page = ui.getByRole('main', { name: 'Configurações' });
  await expect(page.getByText('Abrir links de outros aplicativos em quarentena')).toBeVisible();
  await expect(page.getByText('Corrigir ortografia')).toHaveCount(0);

  await ui.evaluate(async () => {
    await (
      window as unknown as { glove: { settings: { setSpellcheck(on: boolean): Promise<unknown> } } }
    ).glove.settings.setSpellcheck(true);
  });
  const spellcheck = await app.evaluate(({ webContents }) => {
    const tab = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/campo'));
    return tab
      ? {
          enabled: tab.session.isSpellCheckerEnabled(),
          languages: tab.session.getSpellCheckerLanguages(),
        }
      : null;
  });
  expect(spellcheck).toEqual({ enabled: false, languages: [] });
});
