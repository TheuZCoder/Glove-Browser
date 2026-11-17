import { EyeOff, Globe2, Hand, Moon, Plus, RotateCw, X } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { MediaCaptureIndicator } from '../media-capture/MediaCaptureIndicator';
import { dropPosition, slotAt } from './tab-order';
import { tabTitle } from './tab-title';

type TabStripProps = {
  tabs: TabState[];
  activeTabId: number | null;
  isPrivate: boolean;
  onActivate: (tabId: number) => void;
  onClose: (tabId: number) => void;
  /** Arrastar e soltar: a aba vai para a posição `toIndex` (FEAT-015). */
  onMove: (tabId: number, toIndex: number) => void;
  onOpen: () => void;
};

/** Aba sendo arrastada e o vão onde ela cairia agora. */
type Drag = { tabId: number; from: number; slot: number | null };

export function TabStrip({
  tabs,
  activeTabId,
  isPrivate,
  onActivate,
  onClose,
  onMove,
  onOpen,
}: TabStripProps) {
  const [drag, setDrag] = useState<Drag | null>(null);

  const hover = (event: DragEvent<HTMLDivElement>, index: number) => {
    if (!drag) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const slot = slotAt(index, event.clientX, left, width);
    if (slot !== drag.slot) setDrag({ ...drag, slot });
  };

  const drop = (event: DragEvent<HTMLDivElement>) => {
    if (!drag) return;
    event.preventDefault();
    const to = drag.slot === null ? null : dropPosition(drag.from, drag.slot);
    if (to !== null) onMove(drag.tabId, to);
    setDrag(null);
  };

  /** Linha que mostra onde a aba cai; só nos vãos que mudam a ordem. */
  const markerAt = (index: number): 'before' | 'after' | null => {
    const slot = drag?.slot ?? null;
    if (!drag || slot === null || dropPosition(drag.from, slot) === null) return null;
    if (slot === index) return 'before';
    if (slot === index + 1 && index === tabs.length - 1) return 'after';
    return null;
  };

  return (
    <div className="tab-strip">
      <div className="logo" title={t.app.name}>
        <Hand size={18} strokeWidth={2.4} />
        <span>GLOVE</span>
      </div>
      <div className="tabs" role="tablist" aria-label={t.tabs.listLabel}>
        {tabs.map((tab, index) => {
          const selected = tab.id === activeTabId;
          const title = tabTitle(tab);
          const marker = markerAt(index);
          const classes = [
            'tab',
            selected && 'selected',
            tab.isSuspended && 'suspended',
            drag?.tabId === tab.id && 'dragging',
            marker && `drop-${marker}`,
          ];
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className={classes.filter(Boolean).join(' ')}
              data-suspended={tab.isSuspended}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                // Sem dado, o Chromium não começa o arrasto.
                event.dataTransfer.setData('text/plain', tab.url || title);
                setDrag({ tabId: tab.id, from: index, slot: null });
              }}
              onDragOver={(event) => {
                hover(event, index);
              }}
              onDrop={drop}
              onDragEnd={() => {
                setDrag(null);
              }}
              onClick={() => {
                onActivate(tab.id);
              }}
              // Botão do meio fecha a aba, como nos outros navegadores (RF-NAV-02).
              onMouseDown={(event) => {
                if (event.button === 1) event.preventDefault();
              }}
              onAuxClick={(event) => {
                if (event.button !== 1) return;
                event.preventDefault();
                onClose(tab.id);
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
