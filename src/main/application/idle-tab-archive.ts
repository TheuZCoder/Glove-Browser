import type { ArchiveIdleTabsAfter } from '../../contracts/idle-tabs';
import type { TabToSave } from '../domain/saved-tabs/saved-tabs';
import { splitIdleTabs } from '../domain/session/idle-tabs';
import { dayOf, type SavedWindow } from '../domain/session/saved-session';

export type IdleTabArchiveOptions = {
  afterDays: ArchiveIdleTabsAfter;
  now: number;
  /** Grava um grupo em "Abas guardadas"; `false` se nem todas entraram. */
  save: (tabs: readonly TabToSave[]) => boolean;
};

/**
 * Ao abrir o Glove (FEAT-135): as abas restauradas paradas há `afterDays` dias vão, por janela,
 * para um grupo de "Abas guardadas", e as janelas voltam sem elas. Desligado, ou se gravar falha,
 * a janela volta inteira: nenhuma aba se perde. Nada aqui fica residente.
 */
export function archiveIdleTabs(
  windows: readonly SavedWindow[],
  { afterDays, now, save }: IdleTabArchiveOptions,
): SavedWindow[] {
  if (afterDays === null) return [...windows];
  const today = dayOf(now);
  return windows.map((saved) => {
    const { window, idle } = splitIdleTabs(saved, today, afterDays);
    if (idle.length === 0) return saved;
    const tabs = idle.map(({ url, title }) => ({ url, title, favicon: null }));
    return save(tabs) ? window : saved;
  });
}
