import type { Page } from '@playwright/test';
import axe from 'axe-core';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, navigate, test } from './glove-app';

// Auditoria de acessibilidade (FEAT-030, RNF-A11Y). O axe confere cada tela da UI nas regras
// WCAG 2.1 A e AA; nenhuma violação é tolerada.
// O `@axe-core/playwright` abre uma página nova, o que o Electron não aceita; o axe entra
// direto na UI pelo protocolo de depuração, que não passa pela CSP.
async function violations(ui: Page) {
  if (!(await ui.evaluate(() => 'axe' in globalThis))) await ui.evaluate(axe.source);
  const { violations } = await ui.evaluate(() =>
    (globalThis as unknown as { axe: typeof axe }).axe.run({
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    }),
  );
  return violations.map(({ id, help, nodes }) => ({
    id,
    help,
    targets: nodes.map(({ target }) => target.join(' ')),
  }));
}

// Cada tema tem a sua paleta (FEAT-065, CA-08): as duas passam pela mesma auditoria.
for (const appearance of ['dark', 'light'] as const) {
  test(`telas principais sem violações WCAG 2.1 AA (tema ${appearance})`, async ({
    glove: { ui },
    server,
  }) => {
    await ui.evaluate(
      (chosen) =>
        (globalThis as unknown as { glove: GloveAPI }).glove.settings.setAppearance(chosen),
      appearance,
    );
    await auditMainScreens(ui, server.url('/'));
  });
}

async function auditMainScreens(ui: Page, pageUrl: string): Promise<void> {
  const report: Record<string, unknown> = {};
  report['nova guia'] = await violations(ui);

  await navigate(ui, pageUrl);
  await expect(ui.getByRole('tab', { name: /Inicio/ })).toBeVisible();
  report['página aberta'] = await violations(ui);

  await ui.locator('.protection-button').click();
  await expect(ui.locator('.protection-button')).toHaveAttribute('aria-expanded', 'true');
  report['painel de privacidade'] = await violations(ui);
  await ui.keyboard.press('Escape');

  await ui.getByRole('combobox', { name: 'Barra de endereço' }).fill('Ini');
  await expect(
    ui.getByRole('listbox', { name: 'Sugestões do histórico e dos favoritos' }),
  ).toBeVisible();
  report['sugestões'] = await violations(ui);
  await ui.keyboard.press('Escape');

  for (const name of ['Configurações', 'Histórico', 'Favoritos']) {
    await ui.getByRole('button', { name, exact: true }).click();
    await expect(ui.getByRole('main', { name })).toBeVisible();
    report[name] = await violations(ui);
    await ui.keyboard.press('Escape');
    await expect(ui.getByRole('main', { name })).toBeHidden();
  }

  for (const name of ['Gerenciador de tarefas', 'Avisos de licença de terceiros']) {
    await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
    await ui.getByRole('main', { name: 'Configurações' }).getByRole('button', { name }).click();
    await expect(ui.getByRole('main', { name })).toBeVisible();
    report[name] = await violations(ui);
    await ui.keyboard.press('Escape');
    await expect(ui.getByRole('main', { name })).toBeHidden();
  }

  expect(report).toEqual(Object.fromEntries(Object.keys(report).map((key) => [key, []])));
}

test('as abas seguem o padrão do teclado: setas trocam, Delete fecha', async ({
  glove: { ui },
}) => {
  const newTab = ui.getByRole('button', { name: 'Nova guia', exact: true });
  await newTab.click();
  await newTab.click();
  await expect(ui.getByRole('tab')).toHaveCount(3);
  const selected = ui.getByRole('tab', { selected: true });

  await selected.focus();
  await ui.keyboard.press('Home');
  await expect(ui.getByRole('tab').nth(0)).toHaveAttribute('aria-selected', 'true');
  await expect(ui.getByRole('tab').nth(0)).toBeFocused();
  await ui.keyboard.press('ArrowLeft');
  await expect(ui.getByRole('tab').nth(2)).toHaveAttribute('aria-selected', 'true');
  await ui.keyboard.press('ArrowRight');
  await expect(ui.getByRole('tab').nth(0)).toHaveAttribute('aria-selected', 'true');

  await ui.keyboard.press('Delete');
  await expect(ui.getByRole('tab')).toHaveCount(2);
});

test('com movimento reduzido, o ícone de carregando não gira', async ({ glove: { ui } }) => {
  await ui.emulateMedia({ reducedMotion: 'reduce' });
  // A regra vale para todo elemento; a sonda usa a mesma classe do ícone que gira.
  const duration = await ui.evaluate(() => {
    // Os testes compilam sem os tipos do DOM; só o necessário aqui.
    type Element = { className: string };
    const page = globalThis as unknown as {
      document: { createElement(tag: string): Element; body: { append(node: Element): void } };
      getComputedStyle(element: Element): { animationDuration: string };
    };
    const probe = page.document.createElement('span');
    probe.className = 'spin';
    page.document.body.append(probe);
    return page.getComputedStyle(probe).animationDuration;
  });
  expect(Number.parseFloat(duration)).toBeLessThan(0.001);
});
