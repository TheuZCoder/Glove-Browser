import type { Page } from '@playwright/test';
import axe from 'axe-core';

// O `@axe-core/playwright` abre uma página nova, o que o Electron não aceita; o axe entra
// direto na UI pelo protocolo de depuração, que não passa pela CSP.
/** As violações WCAG 2.1 A e AA da UI agora (FEAT-030). */
export async function violations(ui: Page) {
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
