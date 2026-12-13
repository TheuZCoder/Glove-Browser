/**
 * Lista de páginas do botão Voltar e do botão Avançar (FEAT-158, RF-NAV-47). Esta regra só decide
 * quais páginas aparecem, em que ordem e com que rótulo; o adaptador do Electron lê o histórico da
 * aba, desenha o menu nativo e pula para a página escolhida.
 */
import { recentlyClosedLabel } from '../tab-menu/tab-menu';

/** Uma página do histórico de voltar e avançar da aba. */
export type HistoryPage = { url: string; title: string };

/** O histórico de voltar e avançar de uma aba e a posição da página que está aberta. */
export type PageHistoryList = { pages: readonly HistoryPage[]; index: number };

export type HistoryDirection = 'back' | 'forward';

/** Um item da lista: quantas páginas pular (negativo volta) e o que a pessoa lê. */
export type HistoryMenuItem = { offset: number; label: string };

/** Como nos outros navegadores: mais do que isto vira uma lista longa demais para ler. */
export const HISTORY_MENU_LIMIT = 15;

/**
 * As páginas para trás (da mais perto para a mais longe) ou para a frente da página aberta, até
 * `HISTORY_MENU_LIMIT`. Vazio se não há para onde ir ou se a posição é inválida.
 */
export function historyMenuItems(
  { pages, index }: PageHistoryList,
  direction: HistoryDirection,
): HistoryMenuItem[] {
  if (!Number.isInteger(index) || index < 0 || index >= pages.length) return [];
  const step = direction === 'back' ? -1 : 1;
  const items: HistoryMenuItem[] = [];
  for (let offset = step; items.length < HISTORY_MENU_LIMIT; offset += step) {
    const page = pages[index + offset];
    if (!page) break;
    items.push({ offset, label: recentlyClosedLabel(page) });
  }
  return items;
}
