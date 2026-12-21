import { EyeOff, Globe, Hand, Plus, RefreshCw } from 'lucide-react';
import type { TabState } from '../../../contracts/browser-state';
import type { TorState } from '../../../contracts/tor';
import { t } from '../../i18n';
import { TAB_CARD_ID, TabCard } from './TabCard';
import { TabItem } from './TabItem';
import { useTabCard } from './use-tab-card';
import { useTabKeys } from './use-tab-keys';
import { useTabDrag } from './use-tab-drag';
import { useTabScroll } from './use-tab-scroll';
import { badgeVersion } from './badge-version';

type TabStripProps = {
  tabs: TabState[];
  activeTabId: number | null;
  isPrivate: boolean;
  /** Conexão à rede Tor, só na janela Tor (FEAT-035). */
  tor: TorState | null;
  onActivate: (tabId: number) => void;
  /** As duas abas da tela dividida, se houver; Ctrl+clique divide com a ativa (FEAT-123). */
  splitIds: readonly number[];
  onSplit: (tabId: number) => void;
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

/** A dica da aba sob o mouse ou o foco (FEAT-118). */
function HoverCard({
  tabs,
  activeTabId,
  hover,
}: {
  tabs: readonly TabState[];
  activeTabId: number | null;
  hover: ReturnType<typeof useTabCard>;
}) {
  const { card } = hover;
  const tab = card && tabs.find(({ id }) => id === card.tabId);
  if (!card || !tab) return null;
  return (
    <TabCard
      tab={tab}
      isActive={tab.id === activeTabId}
      left={card.left}
      memory={card.memory}
      onSuspend={(memory) => {
        hover.close();
        void window.glove.tasks.suspend({ windowId: memory.windowId, tabId: tab.id });
      }}
      onMouseEnter={hover.keep}
      onMouseLeave={hover.hide}
    />
  );
}

export function TabStrip({
  tabs,
  activeTabId,
  isPrivate,
  tor,
  onActivate,
  splitIds,
  onSplit,
  onClose,
  onToggleMute,
  onShowMenu,
  onMove,
  onOpen,
  onNewTorIdentity,
}: TabStripProps) {
  const drag = useTabDrag(tabs.length, onMove);
  const hover = useTabCard();
  const keys = useTabKeys(tabs, { onActivate, onClose, onEscape: hover.close });
  const { stripRef, onWheel } = useTabScroll(
    activeTabId,
    tabs.findIndex(({ id }) => id === activeTabId),
  );

  return (
    <div className="tab-strip">
      <Logo />
      <div
        ref={stripRef}
        className="tabs"
        role="tablist"
        aria-label={t.tabs.listLabel}
        onWheel={onWheel}
      >
        {tabs.map((tab, index) => (
          <TabItem
            key={tab.id}
            tab={tab}
            selected={tab.id === activeTabId}
            dragging={drag.draggingId === tab.id}
            marker={drag.markerAt(index)}
            drag={(data) => drag.handlersFor(tab.id, index, data)}
            register={keys.register(tab.id)}
            onKeyDown={(event) => {
              keys.keyDown(event, index);
            }}
            inSplit={splitIds.includes(tab.id)}
            onActivate={(split) => {
              if (split && tab.id !== activeTabId) onSplit(tab.id);
              else onActivate(tab.id);
            }}
            onClose={() => {
              onClose(tab.id);
            }}
            onToggleMute={onToggleMute}
            onShowMenu={() => {
              hover.close();
              onShowMenu(tab.id);
            }}
            onHover={(element) => {
              if (drag.draggingId === null) hover.show(tab.id, element);
            }}
            onHoverEnd={hover.hide}
            describedBy={hover.card?.tabId === tab.id ? TAB_CARD_ID : undefined}
          />
        ))}
      </div>
      <NewTabButton onOpen={onOpen} />
      <div className="tab-spacer" />
      <WindowBadge isPrivate={isPrivate} tor={tor} onNewTorIdentity={onNewTorIdentity} />
      <div className="version">{t.app.versionBadge(badgeVersion(__GLOVE_VERSION__))}</div>
      <HoverCard tabs={tabs} activeTabId={activeTabId} hover={hover} />
    </div>
  );
}
