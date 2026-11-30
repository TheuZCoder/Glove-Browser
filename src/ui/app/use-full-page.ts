import { useCallback, useEffect, useState } from 'react';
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
 * A página cheia aberta agora. Enquanto há uma, ela pede a área da página. Ctrl+H, Ctrl+Shift+O
 * e Shift+Esc chegam do principal, que lê os atalhos.
 */
export function useFullPage(setOverlay: (reason: OverlayReason, open: boolean) => void) {
  const [fullPage, setFullPage] = useState<FullPage | null>(null);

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
    ];
    return () => {
      for (const stop of unsubscribe) stop();
    };
  }, []);

  const closeFullPage = useCallback(() => {
    setFullPage(null);
  }, []);

  return { fullPage, setFullPage, closeFullPage };
}
