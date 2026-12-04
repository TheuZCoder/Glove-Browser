import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, launchGlove, navigate, test } from './glove-app';

// FEAT-046 (D-20). Cada site guarda um cookie e um item no localStorage; ao reabrir o mesmo
// perfil, só o site mantido ainda tem os dele.
test.use({
  pages: {
    '/guarda': `<title>guardado</title><script>
      document.cookie = 'gato=' + location.hostname + '; max-age=3600; path=/';
      localStorage.setItem('gato', '1');
    </script>`,
    '/le': `<title>le</title><script>
      document.title = 'ls:' + (localStorage.getItem('gato') ?? 'vazio');
    </script>`,
  },
});

const section = (ui: Page) => ui.getByRole('region', { name: 'Limpar ao sair' });

async function openSettings(ui: Page): Promise<void> {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await expect(section(ui)).toBeVisible();
}

function cookieDomains(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(async ({ session }) => {
    const cookies = await session.fromPartition('persist:glove-browsing').cookies.get({});
    return cookies.map(({ domain }) => domain ?? '').sort();
  });
}

async function expectStored(ui: Page, url: string, value: '1' | 'vazio'): Promise<void> {
  await navigate(ui, url);
  await expect(ui.getByRole('tab', { name: new RegExp(`^ls:${value}`) })).toBeVisible();
}

test('CA-01..CA-03: ao fechar apaga cookies e dados, menos os do site mantido', async ({
  server,
}) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-clear-exit-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    await openSettings(ui);
    await section(ui).getByRole('switch').click();
    await expect(section(ui).getByRole('status')).toHaveText(
      'Os dados dos sites serão apagados ao fechar o Glove.',
    );
    await section(ui).getByLabel('Site para manter').fill('https://www.fica.test/login');
    await section(ui).getByRole('button', { name: 'Manter site' }).click();
    await expect(section(ui).getByRole('list', { name: 'Sites mantidos' })).toHaveText(
      /fica\.test/,
    );
    await ui.keyboard.press('Escape');

    for (const host of ['fica.test', 'sai.test']) {
      await navigate(ui, server.url('/guarda', host));
      await expect.poll(() => cookieDomains(app)).toContain(host);
    }
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir));
    expect(await cookieDomains(app)).toEqual(['fica.test']);
    await expectStored(ui, server.url('/le', 'fica.test'), '1');
    await expectStored(ui, server.url('/le', 'sai.test'), 'vazio');
    // A opção continua ligada para a próxima vez.
    await openSettings(ui);
    await expect(section(ui).getByRole('switch')).toBeChecked();
    await app.close();
  } finally {
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-04: desligado por padrão, nada é apagado ao fechar', async ({ server }) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-clear-exit-'));
  try {
    let { app, ui } = await launchGlove(userDataDir);
    await openSettings(ui);
    await expect(section(ui).getByRole('switch')).not.toBeChecked();
    await ui.keyboard.press('Escape');
    await navigate(ui, server.url('/guarda', 'sai.test'));
    await expect.poll(() => cookieDomains(app)).toContain('sai.test');
    await app.close();

    ({ app, ui } = await launchGlove(userDataDir));
    expect(await cookieDomains(app)).toEqual(['sai.test']);
    await app.close();
  } finally {
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-05: site inválido na lista é recusado sem mudar nada', async ({ glove: { ui } }) => {
  await openSettings(ui);
  await section(ui).getByLabel('Site para manter').fill('não é site');
  await section(ui).getByRole('button', { name: 'Manter site' }).click();
  await expect(section(ui).getByRole('status')).toHaveText(
    'Algum site da lista não é um endereço válido.',
  );
  await expect(section(ui).getByText('Nenhum site mantido: tudo é apagado.')).toBeVisible();
});
