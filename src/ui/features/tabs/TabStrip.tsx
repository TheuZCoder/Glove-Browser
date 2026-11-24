import { EyeOff, Globe, Globe2, Hand, Moon, Plus, RotateCw, X } from 'lucide-react';
import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import type { TorState } from '../../../contracts/tor';
import { t } from '../../i18n';
import { MediaCaptureIndicator } from '../media-capture/MediaCaptureIndicator';
import { dropPosition, keyTarget, slotAt } from './tab-order';
import { tabTitle } from './tab-title';

type TabStripProps = {
  tabs: TabState[];
  activeTabId: number | null;
  isPrivate: boolean;
  /** Conexão à rede Tor, só na janela Tor (FEAT-035). */
  tor: TorState | null;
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
  tor,
  onActivate,
  onClose,
  onMove,
  onOpen,
}: TabStripProps) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const tabElements = useRef(new Map<number, HTMLDivElement>());

  /** Teclado no padrão de abas do WAI-ARIA: setas, Home e End trocam de aba; Delete fecha. */
  const keyDown = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    const current = tabs[index];
    if (!current) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate(current.id);
      return;
    }
    if (event.key === 'Delete') {
      event.preventDefault();
      onClose(current.id);
      return;
    }
    const target = keyTarget(event.key, index, tabs.length);
    const next = target === null ? undefined : tabs[target];
    if (!next) return;
    event.preventDefault();
    onActivate(next.id);
    tabElements.current.get(next.id)?.focus();
  };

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
            // O botão de fechar fica fora do `role="tab"`: controle dentro de controle confunde
            // o leitor de tela (WCAG 4.1.2).
            <div
              key={tab.id}
              role="presentation"
              className={classes.filter(Boolean).join(' ')}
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
              title={tab.isSuspended ? t.tabs.suspended(tab.url) : tab.url || title}
            >
              <div
                ref={(element) => {
                  if (element) tabElements.current.set(tab.id, element);
                  else tabElements.current.delete(tab.id);
                }}
                role="tab"
                data-suspended={tab.isSuspended}
                aria-selected={selected}
                aria-keyshortcuts="Delete"
                tabIndex={selected ? 0 : -1}
                className="tab-main"
                onKeyDown={(event) => {
                  keyDown(event, index);
                }}
              >
                <TabIcon tab={tab} />
                <span className="tab-label">{title}</span>
                <MediaCaptureIndicator kinds={tab.mediaCapture} variant="tab" />
              </div>
              <button
                type="button"
                className="close-tab"
                // Só para o mouse: a lista de abas só pode ter abas. Teclado e leitor de tela
                // fecham com Delete (anunciado em `aria-keyshortcuts`) ou Ctrl+W.
                tabIndex={-1}
                aria-hidden="true"
                title={t.tabs.close(title)}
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
      {tor && (
        <div
          className="private-badge tor-badge"
          title={t.tabs.torBadgeTitle}
          data-testid="tor-badge"
          data-status={tor.status}
        >
          <Globe size={13} />{' '}
          {tor.status === 'starting'
            ? t.tabs.torBadge.starting(tor.progress)
            : t.tabs.torBadge[tor.status]}
        </div>
      )}
      {isPrivate && !tor && (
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
