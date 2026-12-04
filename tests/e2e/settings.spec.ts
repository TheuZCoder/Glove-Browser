import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, navigate, test } from './glove-app';

// FEAT-008. A página pede notificações ao carregar, como no FEAT-006.
test.use({
  pages: {
    '/pede': `<title>esperando</title><script>
      Notification.requestPermission().then((r) => { document.title = 'resposta:' + r; });
    </script>`,
  },
});

function saved(userDataDir: string): Record<string, unknown> {
  const path = join(userDataDir, 'preferences.json');
  return existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>)
    : {};
}

function activeUrl(ui: Page): Promise<string | undefined> {
  return ui.evaluate(async () => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const result = await glove.browser.getState();
    if (!result.ok) return undefined;
    return result.value.tabs.find(({ id }) => id === result.value.activeTabId)?.url;
  });
}

const openSettings = (ui: Page) => ui.getByRole('button', { name: 'Configurações' }).click();
const settingsPage = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });

test('CA-01/CA-02: a nova guia pede o buscador uma vez e a busca passa a usá-lo', async ({
  glove: { ui, userDataDir },
}) => {
  const choice = ui.getByRole('region', { name: 'Qual buscador você quer usar?' });
  await expect(choice).toBeVisible();
  await choice.getByRole('button', { name: 'Mojeek' }).click();
  await expect(choice).toBeHidden();
  await expect.poll(() => saved(userDataDir).searchEngine).toBe('mojeek');

  await navigate(ui, 'gatos pretos');
  await expect.poll(() => activeUrl(ui)).toBe('https://www.mojeek.com/search?q=gatos%20pretos');

  // CA-03: trocar nas configurações vale na hora.
  await openSettings(ui);
  await settingsPage(ui).getByRole('radio', { name: 'Brave Search' }).click();
  await expect(settingsPage(ui).getByRole('radio', { name: 'Brave Search' })).toBeChecked();
  await ui.keyboard.press('Escape');
  await expect(settingsPage(ui)).toBeHidden();
  await navigate(ui, 'gatos');
  await expect.poll(() => activeUrl(ui)).toBe('https://search.brave.com/search?q=gatos');
});

test('CA-04/CA-05: perfil de recursos e cookies de terceiros', async ({
  glove: { ui, userDataDir },
}) => {
  await openSettings(ui);
  const page = settingsPage(ui);
  await expect(page.getByRole('radio', { name: /Equilíbrio/ })).toBeChecked();
  await page.getByRole('radio', { name: /Economia/ }).click();
  await expect.poll(() => saved(userDataDir).resourceProfile).toBe('economy');

  const cookies = page.getByRole('switch', { name: 'Bloquear cookies de terceiros' });
  await expect(cookies).toBeChecked();
  await expect(page.getByTestId('restart-notice')).toBeHidden();
  await cookies.click();
  await expect(cookies).not.toBeChecked();
  await expect(page.getByTestId('restart-notice')).toBeVisible();
  await expect.poll(() => saved(userDataDir).blockThirdPartyCookies).toBe(false);
});

test('CA-06/CA-07: religar um site liberado e esquecer uma permissão', async ({
  glove: { ui, userDataDir },
  server,
}) => {
  // Libera o site pelo painel de proteção.
  await navigate(ui, server.url('/pede', 'alpha.test'));
  await ui.getByRole('button', { name: 'Sempre neste site' }).click();
  await expect(ui.getByRole('tab', { name: 'resposta:granted' })).toBeVisible();
  await ui.getByTitle('Painel de privacidade').click();
  await ui.getByRole('switch', { name: 'Proteção neste site' }).click();
  await ui.keyboard.press('Escape');
  await expect.poll(() => saved(userDataDir).protectionExceptions).toEqual(['alpha.test']);

  await openSettings(ui);
  const page = settingsPage(ui);
  await page.getByRole('button', { name: 'Proteger alpha.test de novo' }).click();
  // Exato: a lista de sites liberados do limite de CPU começa com a mesma frase.
  await expect(page.getByText('Nenhum site liberado.', { exact: true })).toBeVisible();
  await expect.poll(() => saved(userDataDir).protectionExceptions).toEqual([]);

  await expect(page.getByText('Notificações: permitida')).toBeVisible();
  await page.getByRole('button', { name: 'Esquecer Notificações de alpha.test' }).click();
  await expect(page.getByText('Nenhuma permissão lembrada.')).toBeVisible();
  await expect.poll(() => saved(userDataDir).sitePermissions).toEqual({});

  // Vale na hora: a página pergunta de novo.
  await ui.keyboard.press('Escape');
  await ui.getByRole('button', { name: 'Recarregar' }).click();
  await expect(ui.getByRole('alertdialog')).toBeVisible();
});

test('FEAT-027: atualização automática ligada por padrão e desligável; fora do instalador não confere', async ({
  glove: { ui, userDataDir },
}) => {
  await openSettings(ui);
  const page = settingsPage(ui);
  const autoUpdate = page.getByRole('switch', { name: 'Atualizar o Glove automaticamente' });
  await expect(autoUpdate).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('update-status')).toHaveText('Disponível só no Glove instalado.');

  await autoUpdate.click();
  await expect(autoUpdate).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => saved(userDataDir).autoUpdate).toBe(false);
});
