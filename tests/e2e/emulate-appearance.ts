import type { Page } from '@playwright/test';
import { expect } from './glove-app';

/**
 * Mostra a UI no tema `appearance`, com movimento reduzido. Toda cor da UI é `light-dark()` e
 * segue o `prefers-color-scheme` (FEAT-065), então emular o esquema na UI mostra o mesmo tema que
 * a Aparência escolhida, sem esperar a troca pelo principal.
 */
export async function useAppearance(ui: Page, appearance: 'light' | 'dark'): Promise<void> {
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
