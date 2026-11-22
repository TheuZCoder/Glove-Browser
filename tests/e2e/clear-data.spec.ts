import type { ElectronApplication, Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, navigate, test } from './glove-app';

// FEAT-023. A página guarda um cookie e um item no localStorage; a outra lê o localStorage.
test.use({
  pages: {
    '/guarda': `<title>guardado</title><script>
      document.cookie = 'gato=1; max-age=3600; path=/';
      localStorage.setItem('gato', '1');
    </script>`,
    '/le': `<title>le</title><script>
      document.title = 'ls:' + (localStorage.getItem('gato') ?? 'vazio');
    </script>`,
  },
});

const openSettings = (ui: Page) => ui.getByRole('button', { name: 'Configurações' }).click();
const section = (ui: Page) => ui.getByRole('region', { name: 'Limpar dados de navegação' });

function cookieNames(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(async ({ session }) => {
    const cookies = await session.fromPartition('persist:glove-browsing').cookies.get({});
    return cookies.map(({ name }) => name);
  });
}

function historyUrls(ui: Page): Promise<string[]> {
  return ui.evaluate(async () => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const result = await glove.history.search('', null);
    return result.ok ? result.value.entries.map(({ url }) => url) : [];
  });
}

test('CA-01..CA-04: apaga cookies, dados e histórico do site escolhido', async ({
  glove: { app, ui },
  server,
}) => {
  await navigate(ui, server.url('/guarda'));
  await expect(ui.getByRole('tab', { name: /^guardado/ })).toBeVisible();
  await expect.poll(() => cookieNames(app)).toContain('gato');
  await navigate(ui, server.url('/le'));
  await expect(ui.getByRole('tab', { name: /^ls:1/ })).toBeVisible();
  expect(await historyUrls(ui)).toHaveLength(2);

  await openSettings(ui);
  const form = section(ui);
  // CA-05: um site inválido não apaga nada.
  await form.getByRole('textbox', { name: 'Só deste site (opcional)' }).fill('não é site');
  await form.getByRole('button', { name: 'Apagar dados' }).click();
  await expect(form.getByRole('status')).toContainText('endereço');
  expect(await historyUrls(ui)).toHaveLength(2);

  // Outro site: nada do servidor de teste sai.
  await form.getByRole('textbox', { name: 'Só deste site (opcional)' }).fill('outro.example');
  await form.getByRole('combobox', { name: 'Período' }).selectOption('Desde sempre');
  await form.getByRole('button', { name: 'Apagar dados' }).click();
  await expect(form.getByRole('status')).toHaveText('Dados apagados.');
  expect(await cookieNames(app)).toContain('gato');
  expect(await historyUrls(ui)).toHaveLength(2);

  // O site certo, pelo endereço inteiro.
  await form.getByRole('textbox', { name: 'Só deste site (opcional)' }).fill(server.url('/le'));
  await form.getByRole('button', { name: 'Apagar dados' }).click();
  await expect(form.getByRole('status')).toHaveText('Dados apagados.');
  expect(await cookieNames(app)).not.toContain('gato');
  expect(await historyUrls(ui)).toEqual([]);

  await ui.keyboard.press('Escape');
  await ui.getByRole('button', { name: 'Recarregar' }).click();
  await expect(ui.getByRole('tab', { name: /^ls:vazio/ })).toBeVisible();
});

test('CA-02: a última hora apaga só o histórico recente', async ({ glove: { ui }, server }) => {
  await navigate(ui, server.url('/le'));
  await expect(ui.getByRole('tab', { name: /^ls:/ })).toBeVisible();
  expect(await historyUrls(ui)).toHaveLength(1);

  await openSettings(ui);
  const form = section(ui);
  await expect(form.getByRole('combobox', { name: 'Período' })).toHaveValue('hour');
  await form.getByRole('checkbox', { name: 'Cookies e dados de sites' }).uncheck();
  await form.getByRole('checkbox', { name: 'Imagens e arquivos em cache' }).uncheck();
  await form.getByRole('button', { name: 'Apagar dados' }).click();
  await expect(form.getByRole('status')).toHaveText('Dados apagados.');
  expect(await historyUrls(ui)).toEqual([]);
});
