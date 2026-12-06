import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { DEFAULT_PREFERENCES } from '../../src/main/domain/preferences';
import { expect, test } from './glove-app';

// FEAT-137 (RNF-A11Y-01, WCAG 2.4.3): nas listas das configurações, tirar um site pelo teclado
// não joga o foco para o começo da página. O perfil já abre com três sites em cada lista.
const SITES = ['a.test', 'b.test', 'c.test'];

function seedPreferences(userDataDir: string): void {
  const preferences = {
    ...DEFAULT_PREFERENCES,
    protectionExceptions: SITES,
    sitePermissions: Object.fromEntries(SITES.map((site) => [site, { camera: 'allow' }])),
  };
  writeFileSync(join(userDataDir, 'preferences.json'), JSON.stringify(preferences));
}

/** Quem tem o foco na UI: o nome acessível do botão ou o texto do aviso. */
const focusedText = (ui: Page) =>
  ui.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return 'body';
    return active.getAttribute('aria-label') ?? active.textContent.trim();
  });

/** Tira três linhas pelo teclado: a do meio, a nova última e a que sobrou. */
async function removeAllByKeyboard(
  ui: Page,
  name: (site: string) => string,
  empty: string,
): Promise<void> {
  await ui.getByRole('button', { name: name('b.test'), exact: true }).focus();
  await ui.keyboard.press('Enter');
  // "c.test" toma o lugar de "b.test".
  await expect.poll(() => focusedText(ui)).toBe(name('c.test'));

  // "c.test" era a última: o foco sobe para a nova última.
  await ui.keyboard.press('Enter');
  await expect.poll(() => focusedText(ui)).toBe(name('a.test'));

  // A lista esvazia: o foco vai para o aviso, que o leitor de tela lê.
  await ui.keyboard.press('Enter');
  await expect.poll(() => focusedText(ui)).toBe(empty);
}

test('CA-01..CA-03: sites liberados e permissões lembradas mantêm o foco na lista', async ({
  profile,
}) => {
  seedPreferences(profile.dir);
  const { ui } = await profile.launch();
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const page = ui.getByRole('main', { name: 'Configurações' });
  await expect(page.getByRole('list', { name: 'Sites com a proteção desligada' })).toBeVisible();

  await removeAllByKeyboard(ui, (site) => `Proteger ${site} de novo`, 'Nenhum site liberado.');
  await removeAllByKeyboard(
    ui,
    (site) => `Esquecer Câmera de ${site}`,
    'Nenhuma permissão lembrada.',
  );
});
