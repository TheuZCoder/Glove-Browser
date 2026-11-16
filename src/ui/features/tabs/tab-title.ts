import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';

/** Título exibido na aba: o da página, ou um texto de fallback. */
export function tabTitle(tab: Pick<TabState, 'title' | 'isNewTab'>): string {
  if (tab.title) return tab.title;
  return tab.isNewTab ? t.tabs.newTab : t.tabs.untitled;
}
