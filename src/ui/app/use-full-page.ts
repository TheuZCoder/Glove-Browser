import { useCallback, useEffect, useState } from 'react';
import type { SettingsSectionId } from '../features/settings/settings-catalog';
import type { OverlayReason } from '../shared/use-page-overlay';

/** Páginas que cobrem a área da página, uma por vez (BUG-001). */
export type FullPage =
  | 'settings'
  | 'history'
  | 'bookmarks'
  | 'licenses'
  | 'tasks'
  | 'connections'
  | 'trackers'
  | 'saved-tabs';

/**
 * Pedido de abrir as configurações já numa seção (FEAT-161). Um objeto novo a cada pedido, para
 * o mesmo atalho apertado de novo rolar outra vez até a seção.
 */
export type SettingsJump = { section: SettingsSectionId };

/**
 * A página cheia aberta agora. Enquanto há uma, ela pede a área da página. Ctrl+H, Ctrl+Shift+O
 * e Shift+Esc chegam do principal, que lê os atalhos.
 */
export function useFullPage(setOverlay: (reason: OverlayReason, open: boolean) => void) {
  const [fullPage, setPage] = useState<FullPage | null>(null);
  const [settingsAt, setSettingsAt] = useState<SettingsJump | null>(null);

  /** Abrir uma página pelo botão esquece o pedido de seção: as configurações abrem no topo. */
  const setFullPage = useCallback((page: FullPage | null) => {
    setSettingsAt(null);
    setPage(page);
  }, []);

  useEffect(() => {
    if (fullPage === null) return;
    setOverlay(fullPage, true);
    return () => {
      setOverlay(fullPage, false);
    };
  }, [fullPage, setOverlay]);

  useEffect(() => {
    const { browser } = window.glove;
    const unsubscribe = [
      browser.onOpenHistory(() => {
        setFullPage('history');
      }),
      browser.onOpenBookmarks(() => {
        setFullPage('bookmarks');
      }),
      browser.onOpenTaskManager(() => {
        setFullPage('tasks');
      }),
      browser.onOpenSavedTabs(() => {
        setFullPage('saved-tabs');
      }),
      // Ctrl+Shift+Delete (FEAT-161): as configurações direto em "Limpar dados".
      browser.onOpenClearData(() => {
        setPage('settings');
        setSettingsAt({ section: 'clearData' });
      }),
    ];
    return () => {
      for (const stop of unsubscribe) stop();
    };
  }, [setFullPage]);

  const closeFullPage = useCallback(() => {
    setFullPage(null);
  }, [setFullPage]);

  return { fullPage, settingsAt, setFullPage, closeFullPage };
}
