import type { TabState } from '../../contracts/browser-state';
import type { MediaCaptureKind } from '../../contracts/permissions';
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
