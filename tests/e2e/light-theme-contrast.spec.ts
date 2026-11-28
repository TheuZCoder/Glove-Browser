import type { Page } from '@playwright/test';
import { contrastRatio } from './contrast';
import { expect, test } from './glove-app';

// Contraste do texto digitado e dos ícones nos dois temas (FEAT-084, RNF-A11Y-03). O axe não
// confere o valor de um <input> nem ícones, então as cores são lidas direto do CSS calculado.

/**
 * Toda cor da UI é `light-dark()` e segue o `prefers-color-scheme` (FEAT-065), então emular o
 * esquema na UI mostra o mesmo tema que a Aparência escolhida, sem esperar a troca pelo principal.
 */
async function useAppearance(ui: Page, appearance: 'light' | 'dark'): Promise<void> {
  await ui.emulateMedia({ colorScheme: appearance, reducedMotion: 'reduce' });
  // No Electron, a emulação chega à UI um instante depois, e a barra de endereço tem transição de
  // cor: espera o esquema valer e nenhuma transição em curso, senão a cor lida é a do caminho.
  await expect
    .poll(() =>
      ui.evaluate((scheme) => {
        const page = globalThis as unknown as {
          matchMedia(query: string): { matches: boolean };
          document: { getAnimations(): unknown[] };
        };
        return (
          page.matchMedia(`(prefers-color-scheme: ${scheme})`).matches &&
          page.document.getAnimations().length === 0
        );
      }, appearance),
    )
    .toBe(true);
}

/**
 * Contraste entre a cor do texto de `foreground` e o fundo de `background`. Com `probeClass`, o
 * texto é de um elemento-sonda com essa classe, posto dentro de `background` e retirado logo depois.
 */
async function contrastOf(
  ui: Page,
  { foreground, background, probeClass }: Record<string, string | undefined>,
): Promise<number> {
  const colors = await ui.evaluate(
    ({ foreground, background, probeClass }) => {
      // Os testes compilam sem os tipos do DOM; só o necessário aqui.
      type Element = { className: string; append(node: Element): void; remove(): void };
      const dom = globalThis as unknown as {
        document: {
          createElement(tag: string): Element;
          querySelector(selector: string): Element | null;
        };
        getComputedStyle(element: Element): { color: string; backgroundColor: string };
      };
      const field = dom.document.querySelector(background ?? '');
      if (!field) throw new Error(`${String(background)} não encontrado`);
      const probe = probeClass ? dom.document.createElement('span') : null;
      if (probe) {
        probe.className = probeClass ?? '';
        field.append(probe);
      }
      const text = probe ?? dom.document.querySelector(foreground ?? '');
      if (!text) throw new Error(`${String(foreground)} não encontrado`);
      const result = {
        text: dom.getComputedStyle(text).color,
        field: dom.getComputedStyle(field).backgroundColor,
      };
      probe?.remove();
      return result;
    },
    { foreground, background, probeClass },
  );
  return contrastRatio(colors.text, colors.field);
}

for (const appearance of ['light', 'dark'] as const) {
  test(`o texto digitado na busca da nova guia tem contraste AA (tema ${appearance})`, async ({
    glove: { ui },
  }) => {
    await useAppearance(ui, appearance);
    await ui.getByRole('textbox', { name: 'Pesquisar na web' }).fill('glove');

    expect(
      await contrastOf(ui, { foreground: '.home-search input', background: '.home-search' }),
    ).toBeGreaterThanOrEqual(4.5);
  });

  test(`o cadeado de conexão HTTPS se destaca da barra de endereço (tema ${appearance})`, async ({
    glove: { ui },
  }) => {
    await useAppearance(ui, appearance);
    // Sonda com a mesma classe do cadeado, porque o servidor dos testes é HTTP. Ícone é
    // componente gráfico: a WCAG pede 3:1 (critério 1.4.11).
    expect(
      await contrastOf(ui, { background: '.address-bar', probeClass: 'address-security secure' }),
    ).toBeGreaterThanOrEqual(3);
  });
}
