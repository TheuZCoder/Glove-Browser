import type { Locator, Page } from '@playwright/test';
import { contrastRatio } from './contrast';
import { useAppearance } from './emulate-appearance';
import { expect, test } from './glove-app';

// Anel de foco do teclado igual em todo controle e visível nos dois temas (FEAT-101, RNF-A11Y-02).
// Antes, a lista de escolha e a área de texto ficavam com o anel padrão do Chromium (`auto`), fino
// e com outra cor; o axe não confere foco, então o estilo é lido do CSS calculado.

type FocusRing = { style: string; width: string; color: string; backgrounds: string[] };

/** Chega a `control` pelo teclado (Tab de volta), como quem não usa mouse. */
async function focusByKeyboard(ui: Page, control: Locator): Promise<void> {
  await control.focus();
  await ui.keyboard.press('Tab');
  await ui.keyboard.press('Shift+Tab');
  await expect(control).toBeFocused();
  // Com movimento reduzido, toda propriedade ainda "transiciona" por 0,01 ms (motion.css), e o
  // contorno lido logo depois do foco é o do caminho: espera a transição acabar.
  await expect
    .poll(() =>
      ui.evaluate(
        () =>
          (
            globalThis as unknown as { document: { getAnimations(): unknown[] } }
          ).document.getAnimations().length,
      ),
    )
    .toBe(0);
}

/** Contorno do elemento focado e os fundos dele para cima, do mais próximo ao mais distante. */
function focusRingOfActiveElement(ui: Page): Promise<FocusRing> {
  return ui.evaluate(() => {
    // Os testes compilam sem os tipos do DOM; só o necessário aqui.
    type Element = { parentElement: Element | null; matches(selector: string): boolean };
    type Style = { outlineStyle: string; outlineWidth: string; outlineColor: string };
    const dom = globalThis as unknown as {
      document: { activeElement: Element | null };
      getComputedStyle(element: Element): Style & { backgroundColor: string };
    };
    const focused = dom.document.activeElement;
    if (!focused?.matches(':focus-visible')) throw new Error('nenhum foco de teclado');
    const style = dom.getComputedStyle(focused);
    const backgrounds: string[] = [];
    for (let node = focused.parentElement; node; node = node.parentElement) {
      backgrounds.push(dom.getComputedStyle(node).backgroundColor);
    }
    return {
      style: style.outlineStyle,
      width: style.outlineWidth,
      color: style.outlineColor,
      backgrounds,
    };
  });
}

/** Primeiro fundo opaco atrás do controle: o anel aparece por fora dele (`outline-offset`). */
function backdropOf(ring: FocusRing): string {
  const opaque = ring.backgrounds.find((color) => color.startsWith('rgb('));
  if (!opaque) throw new Error('nenhum fundo opaco atrás do controle');
  return opaque;
}

const controls = {
  'lista de escolha (período de Limpar dados)': (ui: Page) =>
    ui.getByRole('region', { name: 'Limpar dados de navegação' }).getByRole('combobox', {
      name: 'Período',
    }),
  'área de texto (Minhas regras)': (ui: Page) => ui.getByRole('textbox', { name: 'Minhas regras' }),
  'botão (Fechar configurações)': (ui: Page) =>
    ui.getByRole('button', { name: 'Fechar configurações' }),
};

for (const appearance of ['light', 'dark'] as const) {
  for (const [name, find] of Object.entries(controls)) {
    test(`${name} mostra o anel de foco do teclado (tema ${appearance})`, async ({
      glove: { ui },
    }) => {
      await useAppearance(ui, appearance);
      await ui.getByRole('button', { name: 'Configurações' }).click();
      await focusByKeyboard(ui, find(ui));

      const ring = await focusRingOfActiveElement(ui);
      expect(ring.style).toBe('solid');
      expect(ring.width).toBe('2px');
      // Componente de interface: a WCAG pede 3:1 contra o que está em volta (critério 1.4.11).
      expect(contrastRatio(ring.color, backdropOf(ring))).toBeGreaterThanOrEqual(3);
    });
  }
}
