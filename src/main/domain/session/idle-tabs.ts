import type { SavedTab, SavedWindow } from './saved-session';

/** O que volta para a barra e o que vai para "Abas guardadas" (FEAT-135). */
export type IdleSplit = { window: SavedWindow; idle: SavedTab[] };

/**
 * Separa as abas de uma janela salva que não foram para a frente há `afterDays` dias ou mais.
 * A aba da frente, as fixadas e as de arquivo antigo (sem data) sempre voltam, então a janela
 * nunca fica vazia. A aba da frente continua a mesma página.
 */
export function splitIdleTabs(saved: SavedWindow, today: number, afterDays: number): IdleSplit {
  const kept: SavedTab[] = [];
  const idle: SavedTab[] = [];
  let active = 0;
  saved.tabs.forEach((tab, index) => {
    const isActive = index === saved.active;
    if (!isActive && isIdle(tab, today, afterDays)) {
      idle.push(tab);
      return;
    }
    if (isActive) active = kept.length;
    kept.push(tab);
  });
  return { window: { tabs: kept, active }, idle };
}

function isIdle(tab: SavedTab, today: number, afterDays: number): boolean {
  return tab.pinned !== true && tab.usedOn !== undefined && today - tab.usedOn >= afterDays;
}
