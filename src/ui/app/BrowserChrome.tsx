import type { BrowserState, TabState } from '../../contracts/browser-state';
import { t } from '../i18n';
import type { ReceiptEntry } from '../../contracts/trackers';
import { FindBar } from '../features/find-bar/FindBar';
import { BookmarksBar } from '../features/bookmarks-bar/BookmarksBar';
import { BlockedPopups } from '../features/blocked-popups/BlockedPopups';
import { Downloads } from '../features/downloads/Downloads';
import { ProtectionPanel } from '../features/protection-panel/ProtectionPanel';
import { TabSearch } from '../features/tab-search/TabSearch';
import { TabStrip } from '../features/tabs/TabStrip';
import { Toolbar } from '../features/toolbar/Toolbar';
import type { PageAction } from '../features/toolbar/PageStatusChips';
import type { GloveAPI } from '../../contracts/glove-api';
import { fail, type Result } from '../../contracts/result';
import type { useCommand } from '../shared/use-command';
import { useOverlayToggle, type OverlayReason } from '../shared/use-page-overlay';
import type { useFindBar } from './use-find-bar';
import type { FullPage } from './use-full-page';

const NO_BLOCKS = { ads: 0, trackers: 0 } as const;
const NO_RECEIPT: readonly ReceiptEntry[] = [];
/** Lista vazia estável, para pop-ups bloqueados e vazamentos barrados. */
const NO_POPUPS: readonly string[] = [];

type BrowserChromeProps = {
  state: BrowserState;
  activeTab: TabState | undefined;
  run: ReturnType<typeof useCommand>;
  onNavigate: (address: string) => void;
  onShowPage: (page: FullPage) => void;
  setOverlay: (reason: OverlayReason, open: boolean) => void;
  find: ReturnType<typeof useFindBar>;
};

/** O que cada aviso da página desfaz (Fase 8). */
const pageActions: Record<PageAction, () => ReturnType<GloveAPI['tabs']['releaseCpu']>> = {
  'release-cpu': () => window.glove.tabs.releaseCpu(),
  'restore-network': () => window.glove.tabs.toggleNetworkCut(),
  'open-normally': () => window.glove.tabs.openNormally(),
  'release-diet': () => window.glove.tabs.releaseDiet(),
  'leave-vault': () => window.glove.blocker.toggleVault(),
  'enable-scripts': () => window.glove.blocker.toggleScripts(),
};

const NO_DOWNLOADS: BrowserState['downloads'] = [];

/** Modo leitura (FEAT-086): sem artigo na página, o aviso vem como os outros erros. */
async function openReader(tabs: GloveAPI['tabs']): Promise<Result<boolean>> {
  const result = await tabs.openReader();
  return result.ok && !result.value
    ? fail('NO_ARTICLE', 'A página não tem artigo para o modo leitura.')
    : result;
}

/** Com a tela compartilhada, só a aba ativa mostra título e endereço (FEAT-061). */
function maskedTabs(tabs: BrowserState['tabs'], activeTabId: number | null) {
  return tabs.map((tab) =>
    tab.id === activeTabId ? tab : { ...tab, title: t.presenting.maskedTab, url: '' },
  );
}

/** A parte de cima da janela: abas, barra de ferramentas e os painéis à direita dela. */
/** O que os cliques na faixa de abas pedem ao processo principal. */
function tabStripActions(run: ReturnType<typeof useCommand>, tabs: GloveAPI['tabs']) {
  return {
    onActivate: (tabId: number) => {
      run(tabs.activate(tabId));
    },
    onSplit: (tabId: number) => {
      run(tabs.split(tabId));
    },
    onClose: (tabId: number) => {
      run(tabs.close(tabId));
    },
    onToggleMute: (tabId: number) => {
      run(tabs.toggleMute(tabId));
    },
    onShowMenu: (tabId: number) => {
      run(tabs.showMenu(tabId));
    },
    onMove: (tabId: number, toIndex: number) => {
      run(tabs.move(tabId, toIndex));
    },
    onOpen: () => {
      run(tabs.open());
    },
    onNewTorIdentity: () => {
      run(window.glove.tor.newIdentity());
    },
  };
}

/** Voltar, avançar, recarregar, parar e página inicial, na aba ativa. */
function navigationActions(run: ReturnType<typeof useCommand>, tabs: GloveAPI['tabs']) {
  return {
    onBack: () => {
      run(tabs.goBack());
    },
    onForward: () => {
      run(tabs.goForward());
    },
    onShowHistoryList: (direction: 'back' | 'forward') => {
      run(tabs.showHistoryMenu(direction));
    },
    onReload: () => {
      run(tabs.reload());
    },
    onStop: () => {
      run(tabs.stop());
    },
    onHome: () => {
      run(tabs.open());
    },
  };
}

export function BrowserChrome(props: BrowserChromeProps) {
  const { state, activeTab, run, onNavigate, onShowPage, setOverlay, find } = props;
  const { tabs, windows } = window.glove;
  const onSuggestionsOpenChange = useOverlayToggle(setOverlay, 'suggestions');
  return (
    <header className="chrome">
      <TabStrip
        tabs={state.presenting ? maskedTabs(state.tabs, state.activeTabId) : state.tabs}
        activeTabId={state.activeTabId}
        isPrivate={state.isPrivate}
        tor={state.tor}
        splitIds={state.split ? [state.split.leftId, state.split.rightId] : []}
        {...tabStripActions(run, tabs)}
      />
      <Toolbar
        activeTab={activeTab}
        proxied={state.proxied}
        {...navigationActions(run, tabs)}
        onNavigate={onNavigate}
        onSwitchToTab={(tabId) => {
          run(tabs.activate(tabId));
        }}
        onOpenPrivateWindow={() => {
          run(windows.openPrivate());
        }}
        onOpenTorWindow={() => {
          run(windows.openTor());
        }}
        onOpenSettings={() => {
          onShowPage('settings');
        }}
        onOpenHistory={() => {
          onShowPage('history');
        }}
        onOpenBookmarks={() => {
          onShowPage('bookmarks');
        }}
        onSuggestionsOpenChange={onSuggestionsOpenChange}
        onToggleBookmark={() => {
          run(window.glove.bookmarks.toggle());
        }}
        onResetZoom={() => {
          run(tabs.resetZoom());
        }}
        onOpenReader={() => {
          run(openReader(tabs));
        }}
        onToggleMiniPlayer={() => {
          run(tabs.toggleMiniPlayer());
        }}
        onPageAction={(action) => {
          run(pageActions[action]());
        }}
        findBar={find.isShown && <ActiveFindBar {...props} />}
        presenting={state.presenting}
        onTogglePresenting={() => {
          run(window.glove.browser.togglePresenting());
        }}
        gameMode={state.gameMode}
        onToggleGameMode={() => {
          run(window.glove.browser.toggleGameMode());
        }}
        trailing={<ToolbarPanels {...props} />}
      />
      {state.settings.bookmarksBar && <ChromeBookmarksBar {...props} />}
    </header>
  );
}

/** Barra de favoritos (FEAT-162), só com a opção ligada. */
function ChromeBookmarksBar({ state, run, onNavigate }: BrowserChromeProps) {
  return (
    <BookmarksBar
      revision={state.bookmarksRevision}
      presenting={state.presenting}
      onOpen={onNavigate}
      onOpenInNewTab={(url) => {
        run(window.glove.tabs.openInBackground(url));
      }}
    />
  );
}

/** A página da janela Tor anunciou a versão `.onion`: um clique abre por ela (FEAT-116). */
function OnionButton({ url, onNavigate }: { url: string; onNavigate: (address: string) => void }) {
  return (
    <button
      type="button"
      className="onion-location"
      title={t.toolbar.onionLocationTitle}
      onClick={() => {
        onNavigate(url);
      }}
    >
      {t.toolbar.onionLocation}
    </button>
  );
}

/** Downloads, pop-ups bloqueados e proteção: cada painel pede a área da página ao abrir. */
function ToolbarPanels(props: BrowserChromeProps) {
  const { state, activeTab, run, setOverlay } = props;
  const onion = state.presenting ? null : (activeTab?.onionLocation ?? null);
  const { tabs, downloads } = window.glove;
  const onDownloadsOpenChange = useOverlayToggle(setOverlay, 'downloads');
  const onPopupsOpenChange = useOverlayToggle(setOverlay, 'popups');
  const onTabSearchOpenChange = useOverlayToggle(setOverlay, 'tab-search');
  return (
    <>
      {onion !== null && <OnionButton url={onion} onNavigate={props.onNavigate} />}
      <TabSearch
        tabs={state.presenting ? maskedTabs(state.tabs, state.activeTabId) : state.tabs}
        onActivate={(tabId) => {
          run(tabs.activate(tabId));
        }}
        onClose={(tabId) => {
          run(tabs.close(tabId));
        }}
        onOpenChange={onTabSearchOpenChange}
      />
      <Downloads
        downloads={state.presenting ? NO_DOWNLOADS : state.downloads}
        onPause={(id) => {
          run(downloads.pause(id));
        }}
        onResume={(id) => {
          run(downloads.resume(id));
        }}
        onCancel={(id) => {
          run(downloads.cancel(id));
        }}
        onRetry={(id) => {
          run(downloads.retry(id));
        }}
        onShowInFolder={(id) => {
          run(downloads.showInFolder(id));
        }}
        onClear={() => {
          run(downloads.clear());
        }}
        onOpenChange={onDownloadsOpenChange}
      />
      <BlockedPopups
        popups={activeTab?.blockedPopups ?? NO_POPUPS}
        onOpenPopup={(index) => {
          run(tabs.openBlockedPopup(index));
        }}
        onOpenChange={onPopupsOpenChange}
      />
      <ActiveProtectionPanel {...props} />
    </>
  );
}

/** O que a aba ativa encontrou; sem aba, nada. */
function activePage(activeTab: BrowserChromeProps['activeTab']) {
  if (!activeTab) {
    return {
      pageBlocked: NO_BLOCKS,
      site: null,
      formLeaks: NO_POPUPS,
      fingerprinters: NO_POPUPS,
      receipt: NO_RECEIPT,
      networkCut: false,
      vault: false,
      scriptsOff: null,
    };
  }
  return {
    pageBlocked: activeTab.blocked,
    site: activeTab.site,
    formLeaks: activeTab.formLeaks,
    fingerprinters: activeTab.fingerprinters,
    receipt: activeTab.receipt,
    networkCut: activeTab.pageStatus.networkCut,
    vault: activeTab.pageStatus.vault,
    scriptsOff: activeTab.pageStatus.scriptsOff,
  };
}

/** Proteção da aba ativa: bloqueador, escudo, recibo e corte de rede. */
function ActiveProtectionPanel({
  state,
  activeTab,
  run,
  setOverlay,
  onShowPage,
}: BrowserChromeProps) {
  const { tabs, blocker } = window.glove;
  const onPanelOpenChange = useOverlayToggle(setOverlay, 'panel');
  return (
    <ProtectionPanel
      blocker={state.blocker}
      {...activePage(activeTab)}
      onToggle={() => {
        run(blocker.toggle());
      }}
      onToggleSite={() => {
        run(blocker.toggleSite());
      }}
      onSetFilterUpdates={(enabled) => {
        run(blocker.setFilterUpdates(enabled));
      }}
      onOpenTrackers={() => {
        onShowPage('trackers');
      }}
      onToggleNetworkCut={() => {
        run(tabs.toggleNetworkCut());
      }}
      onToggleVault={() => {
        run(blocker.toggleVault());
      }}
      virtualGamepad={
        activeTab?.site ? state.settings.virtualGamepadSites.includes(activeTab.site) : null
      }
      onToggleVirtualGamepad={
        state.isPrivate || state.tor !== null
          ? null
          : () => {
              run(blocker.toggleVirtualGamepad());
            }
      }
      udp={activeTab?.site ? state.settings.udpSites.includes(activeTab.site) : null}
      onToggleUdp={
        state.isPrivate || state.tor !== null
          ? null
          : () => {
              run(blocker.toggleUdp());
            }
      }
      onToggleScripts={
        state.isPrivate
          ? null
          : () => {
              run(blocker.toggleScripts());
            }
      }
      onOpenChange={onPanelOpenChange}
    />
  );
}

/** A barra de busca na página da aba ativa (FEAT-010). */
function ActiveFindBar({ activeTab, run, find }: BrowserChromeProps) {
  const { tabs } = window.glove;
  return (
    <FindBar
      result={activeTab?.find ?? null}
      focusRequest={find.focusRequest}
      onFind={(text, forward) => {
        run(tabs.findInPage(text, forward));
      }}
      onClose={() => {
        find.close();
        run(tabs.stopFindInPage());
      }}
    />
  );
}
