import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-007. Com a opção de teste, uma aba em segundo plano é suspensa depois de meio segundo.
const FORM_PAGE = `<title>Formulario</title><body><input id="campo" autofocus><script>
  let edited = false;
  document.getElementById('campo').addEventListener('input', () => { edited = true; });
  addEventListener('beforeunload', (event) => { if (edited) event.preventDefault(); });
</script></body>`;

test.use({
  launchArgs: ['--glove-test-suspend-after-ms=500'],
  pages: {
    '/um': '<title>Pagina um</title><body>um</body>',
    '/dois': '<title>Pagina dois</title><body>dois</body>',
    '/form': FORM_PAGE,
  },
});

const tab = (ui: Page, name: string) => ui.getByRole('tab', { name: new RegExp(name) });

/** Quantos conteúdos web de página existem (a UI de cada janela não conta). */
function pageProcesses(app: ElectronApplication): Promise<number> {
  return app.evaluate(
    ({ webContents }) =>
      webContents.getAllWebContents().filter((contents) => contents.getURL().startsWith('http'))
        .length,
  );
}

async function openInNewTab(ui: Page, url: string): Promise<void> {
  await ui.getByRole('button', { name: 'Nova guia' }).click();
  // Espera a nova guia aparecer: a barra de endereço é limpa quando a aba ativa muda.
  await expect(ui.getByRole('tab', { name: /Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, url);
}

test('CA-01/CA-02: a aba em segundo plano é suspensa e volta com o histórico', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/um'));
  await expect(tab(ui, 'Pagina um')).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(tab(ui, 'Pagina dois')).toBeVisible();
  await openInNewTab(ui, server.url('/um'));
  await expect(tab(ui, 'Pagina um')).toBeVisible();

  // A primeira aba sai da memória e mantém título e endereço.
  await expect(tab(ui, 'Pagina dois')).toHaveAttribute('data-suspended', 'true');
  await expect.poll(() => pageProcesses(app)).toBe(1);

  // Ao voltar, a página recarrega e o "Voltar" ainda leva à página anterior.
  await tab(ui, 'Pagina dois').click();
  await expect(tab(ui, 'Pagina dois')).toHaveAttribute('data-suspended', 'false');
  await expect(ui.getByLabel('Barra de endereço')).toHaveValue(server.url('/dois'));
  await ui.getByRole('button', { name: 'Voltar' }).click();
  await expect(tab(ui, 'Pagina um').first()).toHaveAttribute('aria-selected', 'true');
  await expect(ui.getByLabel('Barra de endereço')).toHaveValue(server.url('/um'));
});

test('CA-04: a aba com formulário editado não é suspensa', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/form'));
  await expect(tab(ui, 'Formulario')).toBeVisible();
  // Clicar e digitar de verdade na página: o Chromium só respeita o `beforeunload` depois de um
  // gesto do usuário. O clique também dá o foco ao campo, o que `focus()` sozinho não garante no
  // Windows.
  await app.evaluate(async ({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/form'));
    if (!page) throw new Error('Página do formulário não encontrada.');
    // Conta as recusas da página, para distinguir "recusou sair" de "nem foi tentado".
    const counter = globalThis as unknown as { refusals: number };
    counter.refusals = 0;
    page.on('will-prevent-unload', () => (counter.refusals += 1));

    const center: unknown = await page.executeJavaScript(`(() => {
      const box = document.getElementById('campo').getBoundingClientRect();
      return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    })()`);
    const { x, y } = center as { x: number; y: number };
    page.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    page.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
    for (const keyCode of ['a', 'b']) {
      page.sendInputEvent({ type: 'keyDown', keyCode });
      page.sendInputEvent({ type: 'char', keyCode });
      page.sendInputEvent({ type: 'keyUp', keyCode });
    }
  });
  // Os eventos de entrada chegam à página de forma assíncrona.
  await expect
    .poll(() =>
      app.evaluate(({ webContents }) =>
        webContents
          .getAllWebContents()
          .find((c) => c.getURL().endsWith('/form'))
          ?.executeJavaScript("document.getElementById('campo').value"),
      ),
    )
    .toBe('ab');

  // O Playwright também enxerga a página da aba e, sem um ouvinte, tenta fechar sozinho o
  // aviso de `beforeunload`, que o Glove já recusou. O ouvinte só evita essa interferência.
  const formPage = app.windows().find((candidate) => candidate.url().endsWith('/form'));
  formPage?.on('dialog', () => undefined);

  await openInNewTab(ui, server.url('/um'));
  await expect(tab(ui, 'Pagina um')).toBeVisible();
  // A página recusou sair uma vez e não é incomodada de novo enquanto estiver nela.
  const refusals = () =>
    app.evaluate(() => (globalThis as unknown as { refusals: number }).refusals);
  await expect.poll(refusals).toBe(1);
  await ui.waitForTimeout(1_500);
  expect(await refusals()).toBe(1);
  await expect(tab(ui, 'Formulario')).toHaveAttribute('data-suspended', 'false');
  expect(await pageProcesses(app)).toBe(2);
});
