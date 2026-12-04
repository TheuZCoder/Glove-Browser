import type { Locator, Page } from '@playwright/test';
import { contrastRatio } from './contrast';
import { useAppearance } from './emulate-appearance';
import { expect, test } from './glove-app';

// Alvos de clique de pelo menos 24 × 24 px (WCAG 2.5.8) e o X de fechar a aba visível com 3:1
// (WCAG 1.4.11) nos dois temas (FEAT-127, RNF-A11Y-04). Antes, fechar aba, alto-falante da aba e
// interruptor tinham 23 px, e o X ficava a 70% de opacidade: 2,8:1 nos dois temas.
// O axe não mede nada disso; o tamanho e a cor vêm da caixa e do CSS calculado.

const MINIMUM_TARGET = 24;
const MINIMUM_NON_TEXT_CONTRAST = 3;

async function expectMinimumTarget(control: Locator): Promise<void> {
  const box = await control.boundingBox();
  if (!box) throw new Error('controle sem caixa: não está visível');
  expect(box.width).toBeGreaterThanOrEqual(MINIMUM_TARGET);
  expect(box.height).toBeGreaterThanOrEqual(MINIMUM_TARGET);
}

/** Cor e opacidade do ícone do X e o fundo da aba atrás dele. */
function closeIconColors(ui: Page): Promise<{ color: string; opacity: string; backdrop: string }> {
  return ui.evaluate(() => {
    type Element = { closest(selector: string): Element | null };
    const dom = globalThis as unknown as {
      document: { querySelector(selector: string): Element | null };
      getComputedStyle(element: Element): {
        color: string;
        opacity: string;
        backgroundColor: string;
      };
    };
    const button = dom.document.querySelector('.tab.selected .close-tab');
    const tab = button?.closest('.tab');
    if (!button || !tab) throw new Error('aba sem botão de fechar');
    const style = dom.getComputedStyle(button);
    return {
      color: style.color,
      opacity: style.opacity,
      backdrop: dom.getComputedStyle(tab).backgroundColor,
    };
  });
}

test('fechar aba e interruptor têm alvo de 24 px ou mais', async ({ glove: { ui } }) => {
  await expectMinimumTarget(ui.locator('.tab.selected .close-tab'));

  await ui.locator('.protection-button').click();
  await expectMinimumTarget(ui.getByRole('switch').first());
});

// FEAT-129: os alvos pequenos que sobravam dentro dos painéis. O X do topo dos painéis da barra
// tinha 28 × 22 px, o link do recibo de rastreio 15 px de altura e a trilha dos favoritos 23 px.
test('X do painel e link do recibo têm alvo de 24 px ou mais', async ({ glove: { ui } }) => {
  await ui.locator('.protection-button').click();
  const panel = ui.locator('.protection-popover');
  await expectMinimumTarget(panel.getByRole('button', { name: 'Fechar painel' }));
  await expectMinimumTarget(panel.locator('.page-receipt-open'));
});

test('a trilha dos favoritos tem alvo de 24 px ou mais', async ({ glove: { ui } }) => {
  await ui.getByRole('button', { name: 'Favoritos', exact: true }).first().click();
  await expectMinimumTarget(ui.locator('.bookmarks-crumb').first());
});

for (const appearance of ['light', 'dark'] as const) {
  test(`o X de fechar a aba tem contraste de 3:1 (tema ${appearance})`, async ({
    glove: { ui },
  }) => {
    await useAppearance(ui, appearance);
    const { color, opacity, backdrop } = await closeIconColors(ui);
    // Opacidade baixa apaga o ícone sem mudar a cor calculada: ela não pode esconder o contraste.
    expect(Number(opacity)).toBe(1);
    expect(contrastRatio(color, backdrop)).toBeGreaterThanOrEqual(MINIMUM_NON_TEXT_CONTRAST);
  });
}
