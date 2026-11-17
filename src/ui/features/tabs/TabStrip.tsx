import { EyeOff, Globe2, Hand, Moon, Plus, RotateCw, X } from 'lucide-react';
import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { MediaCaptureIndicator } from '../media-capture/MediaCaptureIndicator';
import { tabTitle } from './tab-title';

type TabStripProps = {
  tabs: TabState[];
  activeTabId: number | null;
  isPrivate: boolean;
  onActivate: (tabId: number) => void;
  onClose: (tabId: number) => void;
  onOpen: () => void;
};

export function TabStrip({
  tabs,
  activeTabId,
  isPrivate,
  onActivate,
  onClose,
  onOpen,
}: TabStripProps) {
  return (
    <div className="tab-strip">
      <div className="logo" title={t.app.name}>
        <Hand size={18} strokeWidth={2.4} />
        <span>GLOVE</span>
      </div>
      <div className="tabs" role="tablist" aria-label={t.tabs.listLabel}>
        {tabs.map((tab) => {
          const selected = tab.id === activeTabId;
          const title = tabTitle(tab);
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className={`tab ${selected ? 'selected' : ''} ${tab.isSuspended ? 'suspended' : ''}`}
              data-suspended={tab.isSuspended}
              onClick={() => {
                onActivate(tab.id);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') onActivate(tab.id);
              }}
              title={tab.isSuspended ? t.tabs.suspended(tab.url) : tab.url || title}
            >
              <TabIcon tab={tab} />
              <span className="tab-label">{title}</span>
              <MediaCaptureIndicator kinds={tab.mediaCapture} variant="tab" />
              <button
                type="button"
                className="close-tab"
                aria-label={t.tabs.close(title)}
                onClick={(event) => {
                  event.stopPropagation();
                  onClose(tab.id);
                }}
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="icon-button new-tab"
        title={t.tabs.newTabShortcut}
        aria-label={t.tabs.newTab}
        onClick={onOpen}
      >
        <Plus size={18} />
      </button>
      <div className="tab-spacer" />
      {isPrivate && (
        <div className="private-badge" title={t.tabs.privateBadgeTitle} data-testid="private-badge">
          <EyeOff size={13} /> {t.tabs.privateBadge}
        </div>
      )}
      <div className="version">{t.app.versionBadge}</div>
    </div>
  );
}

function TabIcon({ tab }: { tab: TabState }) {
  if (tab.isLoading) return <RotateCw className="spin" size={14} />;
  if (tab.isSuspended) return <Moon size={14} aria-hidden="true" />;
  return <Globe2 size={14} />;
}
