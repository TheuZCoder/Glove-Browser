import type { TabState } from '../../contracts/browser-state';
import type { MediaCaptureKind } from '../../contracts/permissions';
import { savedWindowOf, type SavedWindow } from '../domain/session/saved-session';
import type { TabManagerOptions } from './tab-manager-options';
import { tabSite } from './tab-page';
import { liveView, pageStatusOf, tabStateOf, type TabRecord } from './tab-record';

const NO_MEDIA_CAPTURE: readonly MediaCaptureKind[] = [];

function mediaCaptureOf(tab: TabRecord, options: TabManagerOptions): readonly MediaCaptureKind[] {
  const view = liveView(tab);
  if (!view || tab.isNewTab) return NO_MEDIA_CAPTURE;
  return options.mediaCaptureOf?.(view.contentsId) ?? NO_MEDIA_CAPTURE;
}

/** O estado das abas publicado para a UI. */
export function tabStates(tabs: readonly TabRecord[], options: TabManagerOptions): TabState[] {
  return tabs.map((tab) =>
    tabStateOf(tab, {
      site: tabSite(tab),
      mediaCapture: mediaCaptureOf(tab, options),
      isBookmarked: !tab.isNewTab && !tab.error && (options.isBookmarked?.(tab.url) ?? false),
      pageStatus: pageStatusOf(tab, options),
    }),
  );
}

/**
 * As abas com página web da janela, para restaurar ao iniciar (FEAT-024), fixadas também, com o
 * dia em que cada uma esteve na frente (FEAT-135): a da frente está em uso agora.
 */
export function sessionWindowOf(
  tabs: readonly TabRecord[],
  activeId: number | null,
  now: number,
): SavedWindow | null {
  return savedWindowOf(
    tabs.map((tab) => ({
      url: tab.url,
      title: tab.title,
      isNewTab: tab.isNewTab,
      active: tab.id === activeId,
      pinned: tab.pinned,
      usedAt: tab.id === activeId ? now : tab.inactiveSince,
    })),
  );
}
