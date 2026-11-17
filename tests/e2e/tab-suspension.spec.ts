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
  // Digitar de verdade na página: o Chromium só respeita o `beforeunload` depois de um gesto.
  await app.evaluate(async ({ webContents }) => {
    const page = webContents.getAllWebContents().find((c) => c.getURL().endsWith('/form'));
    if (!page) throw new Error('Página do formulário não encontrada.');
    page.focus();
    for (const keyCode of ['a', 'b']) {
      page.sendInputEvent({ type: 'keyDown', keyCode });
      page.sendInputEvent({ type: 'char', keyCode });
      page.sendInputEvent({ type: 'keyUp', keyCode });
    }
    const value: unknown = await page.executeJavaScript("document.getElementById('campo').value");
    if (value !== 'ab') throw new Error(`O campo recebeu "${String(value)}".`);
    // Conta as recusas da página, para distinguir "recusou sair" de "nem foi tentado".
    const counter = globalThis as unknown as { refusals: number };
    counter.refusals = 0;
    page.on('will-prevent-unload', () => (counter.refusals += 1));
  });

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
