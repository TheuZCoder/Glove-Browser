import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test, visiblePageViews } from './glove-app';

// FEAT-160: Discord, Meet e afins pedem a tela com `getDisplayMedia`, que só sai com um clique e
// em contexto seguro (por isso 127.0.0.1).
// O Xvfb não lista telas: a opção de teste põe uma de mentira, que o Chromium não consegue
// capturar (`NotReadableError`), o que prova que o Glove entregou a escolha à página.
const SHARE_PAGE = `<title>Chamada</title><button id="share">Compartilhar</button><script>
  document.getElementById('share').onclick = () => navigator.mediaDevices
    .getDisplayMedia({ video: true })
    .then(() => { document.title = 'compartilhando'; }, (error) => { document.title = 'negado:' + error.name; });
</script>`;

test.use({
  launchArgs: ['--glove-test-screen-sources'],
  pages: { '/chamada': SHARE_PAGE },
});

const dialog = (ui: Page) => ui.getByRole('alertdialog', { name: /quer ver a sua tela/ });

test('o site pede a tela, o Glove pergunta e cancelar nega', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/chamada'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await clickShare(app);

  await expect(dialog(ui)).toBeVisible();
  await expect(dialog(ui)).toContainText('127.0.0.1 quer ver a sua tela');
  await expect(dialog(ui).getByRole('button', { name: 'Compartilhar' })).toBeDisabled();
  await dialog(ui).getByRole('button', { name: 'Cancelar' }).click();
  // O Electron recusa com `AbortError` (o Chrome usa `NotAllowedError`); os sites tratam os dois.
  await expect(
    ui.getByRole('tab', { name: /^negado:(AbortError|NotAllowedError)$/ }),
  ).toBeVisible();
  await expect(ui.getByTestId('media-capture-toolbar')).toBeHidden();
});

test('escolher a tela entrega à página, acende o ícone e liga o modo tela compartilhada', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/chamada'));
  await expect.poll(() => visiblePageViews(app)).toBe(1);
  await clickShare(app);

  await dialog(ui).getByText('Tela de teste').click();
  await dialog(ui).getByRole('button', { name: 'Compartilhar' }).click();
  await expect(dialog(ui)).toBeHidden();
  // A tela de mentira não abre no Xvfb: o erro vem do Chromium, não da recusa do Glove.
  await expect(
    ui.getByRole('tab', { name: /negado:NotReadableError|compartilhando/ }),
  ).toBeVisible();
  await expect(
    ui.getByRole('img', { name: 'Tela compartilhada em uso nesta guia' }).first(),
  ).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Modo tela compartilhada' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Cada pedido pergunta de novo: nada é lembrado.
  await clickShare(app);
  await expect(dialog(ui)).toBeVisible();
});

/** Clica no botão da página como o usuário: `getDisplayMedia` exige um gesto. */
async function clickShare(app: ElectronApplication): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    await page?.webContents.executeJavaScript('document.getElementById("share").click()', true);
  });
}
