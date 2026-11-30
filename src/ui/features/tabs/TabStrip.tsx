import { EyeOff, Globe, Hand, Plus, RefreshCw } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import type { TorState } from '../../../contracts/tor';
import { t } from '../../i18n';
import { keyTarget } from './tab-order';
import { TabItem } from './TabItem';
import { useTabDrag } from './use-tab-drag';

type TabStripProps = {
  tabs: TabState[];
  activeTabId: number | null;
  isPrivate: boolean;
  /** Conexão à rede Tor, só na janela Tor (FEAT-035). */
  tor: TorState | null;
  onActivate: (tabId: number) => void;
  onClose: (tabId: number) => void;
  /** Silencia ou devolve o som da aba (FEAT-077). */
  onToggleMute: (tabId: number) => void;
  /** Menu do botão direito da aba (FEAT-090). */
  onShowMenu: (tabId: number) => void;
  /** Arrastar e soltar: a aba vai para a posição `toIndex` (FEAT-015). */
  onMove: (tabId: number, toIndex: number) => void;
  onOpen: () => void;
  /** Nova identidade na janela Tor (FEAT-116). */
  onNewTorIdentity: () => void;
};

type WindowBadgeProps = Pick<TabStripProps, 'isPrivate' | 'tor' | 'onNewTorIdentity'>;

/** O selo da janela privada, ou da janela Tor com o estado da conexão e a nova identidade. */
function WindowBadge({ isPrivate, tor, onNewTorIdentity }: WindowBadgeProps) {
  if (tor) {
    return (
      <>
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
        <button
          type="button"
          className="icon-button tor-new-identity"
          title={t.tabs.torNewIdentityTitle}
          aria-label={t.tabs.torNewIdentity}
          onClick={onNewTorIdentity}
        >
          <RefreshCw size={15} />
        </button>
      </>
    );
  }
  if (!isPrivate) return null;
  return (
    <div className="private-badge" title={t.tabs.privateBadgeTitle} data-testid="private-badge">
      <EyeOff size={13} /> {t.tabs.privateBadge}
    </div>
  );
}

function NewTabButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      className="icon-button new-tab"
      title={t.tabs.newTabShortcut}
      aria-label={t.tabs.newTab}
      onClick={onOpen}
    >
      <Plus size={18} />
    </button>
  );
}

function Logo() {
  return (
    <div className="logo" title={t.app.name}>
      <Hand size={18} strokeWidth={2.4} />
      <span>GLOVE</span>
    </div>
  );
}

export function TabStrip({
  tabs,
  activeTabId,
  isPrivate,
  tor,
  onActivate,
  onClose,
  onToggleMute,
  onShowMenu,
  onMove,
  onOpen,
  onNewTorIdentity,
}: TabStripProps) {
  const drag = useTabDrag(tabs.length, onMove);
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
    // A fixada só fecha pelo menu dela (FEAT-090).
    if (event.key === 'Delete' && !current.pinned) {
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

  return (
    <div className="tab-strip">
      <Logo />
      <div className="tabs" role="tablist" aria-label={t.tabs.listLabel}>
        {tabs.map((tab, index) => (
          <TabItem
            key={tab.id}
            tab={tab}
            selected={tab.id === activeTabId}
            dragging={drag.draggingId === tab.id}
            marker={drag.markerAt(index)}
            drag={(data) => drag.handlersFor(tab.id, index, data)}
            register={(element) => {
              if (element) tabElements.current.set(tab.id, element);
              else tabElements.current.delete(tab.id);
            }}
            onKeyDown={(event) => {
              keyDown(event, index);
            }}
            onActivate={() => {
              onActivate(tab.id);
            }}
            onClose={() => {
              onClose(tab.id);
            }}
            onToggleMute={onToggleMute}
            onShowMenu={() => {
              onShowMenu(tab.id);
            }}
          />
        ))}
      </div>
      <NewTabButton onOpen={onOpen} />
      <div className="tab-spacer" />
      <WindowBadge isPrivate={isPrivate} tor={tor} onNewTorIdentity={onNewTorIdentity} />
      <div className="version">{t.app.versionBadge}</div>
    </div>
  );
}
