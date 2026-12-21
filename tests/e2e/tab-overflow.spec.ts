import type { ElectronApplication, Page } from '@playwright/test';
import { expect, test } from './glove-app';

// BUG-009: com abas demais para a largura, as que não cabiam ficavam cortadas e sem como alcançar
// com o mouse, inclusive a aba nova recém-aberta. Agora a faixa rola.

const TAB_COUNT = 20;

/** Onde a aba fica em relação à faixa: inteira à vista, ou cortada/fora. */
async function placement(ui: Page, which: 'selected' | 'first'): Promise<'inside' | 'outside'> {
  return ui.evaluate((which) => {
    const strip = document.querySelector('[role="tablist"]');
    const tab =
      which === 'selected'
        ? document.querySelector('[role="tab"][aria-selected="true"]')?.parentElement
        : document.querySelector('[role="tab"]')?.parentElement;
    if (!strip || !tab) return 'outside';
    const area = strip.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    return box.left >= area.left - 1 && box.right <= area.right + 1 ? 'inside' : 'outside';
  }, which);
}

async function openManyTabs(ui: Page): Promise<void> {
  const newTab = ui.getByRole('button', { name: 'Nova guia', exact: true });
  for (let count = 1; count < TAB_COUNT; count += 1) await newTab.click();
  await expect(ui.getByRole('tab')).toHaveCount(TAB_COUNT);
}

/** Tecla de verdade na UI: o principal lê os atalhos em `before-input-event`. */
async function pressInUi(app: ElectronApplication, keyCode: string): Promise<void> {
  await app.evaluate(({ BrowserWindow }, keyCode) => {
    const contents = BrowserWindow.getAllWindows()[0]?.webContents;
    contents?.focus();
    contents?.sendInputEvent({ type: 'keyDown', keyCode, modifiers: ['control'] });
    contents?.sendInputEvent({ type: 'keyUp', keyCode, modifiers: ['control'] });
  }, keyCode);
}

test('CA-01: a aba nova aberta com a faixa cheia aparece inteira', async ({ glove: { ui } }) => {
  await openManyTabs(ui);
  // As abas não cabem: sem a correção, a ativa (a última) ficava fora da faixa.
  const overflows = await ui.evaluate(() => {
    const strip = document.querySelector('[role="tablist"]');
    return strip ? strip.scrollWidth > strip.clientWidth : false;
  });
  expect(overflows).toBe(true);
  await expect.poll(() => placement(ui, 'selected')).toBe('inside');
  await expect(ui.getByRole('button', { name: 'Nova guia', exact: true })).toBeInViewport();
});

test('CA-02: a roda do mouse sobre a faixa leva às abas do começo', async ({ glove: { ui } }) => {
  await openManyTabs(ui);
  expect(await placement(ui, 'first')).toBe('outside');

  const strip = ui.getByRole('tablist');
  await strip.hover();
  await ui.mouse.wheel(0, -100_000);

  await expect.poll(() => placement(ui, 'first')).toBe('inside');
  await ui.getByRole('tab').first().click();
  await expect(ui.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
});

test('CA-03: trocar de aba por atalho traz a aba à vista', async ({ glove: { app, ui } }) => {
  await openManyTabs(ui);
  await pressInUi(app, '1');
  await expect(ui.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => placement(ui, 'selected')).toBe('inside');

  await pressInUi(app, '9');
  await expect(ui.getByRole('tab').last()).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => placement(ui, 'selected')).toBe('inside');
});
