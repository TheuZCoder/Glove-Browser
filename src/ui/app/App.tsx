import { useCallback, useEffect, useState } from 'react';
import type { PermissionAnswer } from '../../contracts/permissions';
import { ExternalProtocolPrompt } from '../features/external-protocol/ExternalProtocolPrompt';
import { FindBar } from '../features/find-bar/FindBar';
import { HistoryPage } from '../features/history/HistoryPage';
import { BlockedPopups } from '../features/blocked-popups/BlockedPopups';
import { Downloads } from '../features/downloads/Downloads';
import { NewTabPage } from '../features/new-tab/NewTabPage';
import { PageError } from '../features/page-error/PageError';
import { PermissionPrompt } from '../features/permission-prompt/PermissionPrompt';
import { ProtectionPanel } from '../features/protection-panel/ProtectionPanel';
import { SettingsPage } from '../features/settings/SettingsPage';
import { TabStrip } from '../features/tabs/TabStrip';
import { Toast } from '../features/toast/Toast';
import { useToast } from '../features/toast/use-toast';
import { Toolbar } from '../features/toolbar/Toolbar';
import { useCommand } from '../shared/use-command';
import { t } from '../i18n';
import { usePageOverlay } from '../shared/use-page-overlay';
import { useBrowserState } from './use-browser-state';

const NO_BLOCKS = { ads: 0, trackers: 0 } as const;
const NO_POPUPS: readonly string[] = [];

/** Layout da UI do navegador. Só compõe as features e liga as ações a `window.glove`. */
export default function App() {
  const toast = useToast();
  const state = useBrowserState(toast.showError);
  const run = useCommand(toast.showError);
  const overlay = usePageOverlay(toast.showError);
  const { tabs, blocker, windows, permissions, protocols, settings, downloads } = window.glove;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { setOverlay } = overlay;
  const prompt = state.permissionPrompt;
  const promptId = prompt?.id ?? null;
  const hasPrompt = prompt !== null;

  // O diálogo de permissão precisa da área da página enquanto estiver aberto (BUG-001).
  useEffect(() => {
    if (!hasPrompt) return;
    setOverlay('permission', true);
    return () => {
      setOverlay('permission', false);
    };
  }, [hasPrompt, setOverlay]);

  const answerPrompt = useCallback(
    (answer: PermissionAnswer) => {
      if (promptId !== null) run(permissions.answer(promptId, answer));
    },
    [promptId, permissions, run],
  );
  // O pedido de outro aplicativo também precisa da área da página (BUG-001, FEAT-012).
  const protocolPrompt = state.externalProtocolPrompt;
  const protocolPromptId = protocolPrompt?.id ?? null;
  useEffect(() => {
    if (protocolPromptId === null) return;
    setOverlay('protocol', true);
    return () => {
      setOverlay('protocol', false);
    };
  }, [protocolPromptId, setOverlay]);
  const answerProtocol = useCallback(
    (open: boolean) => {
      if (protocolPromptId !== null) run(protocols.answer(protocolPromptId, open));
    },
    [protocolPromptId, protocols, run],
  );

  // A página de configurações cobre a área da página (BUG-001).
  useEffect(() => {
    if (!settingsOpen) return;
    setOverlay('settings', true);
    return () => {
      setOverlay('settings', false);
    };
  }, [settingsOpen, setOverlay]);
  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  // Histórico (FEAT-019): também cobre a área da página; Ctrl+H vem do principal.
  const [historyOpen, setHistoryOpen] = useState(false);
  useEffect(() => {
    if (!historyOpen) return;
    setOverlay('history', true);
    return () => {
      setOverlay('history', false);
    };
  }, [historyOpen, setOverlay]);
  const openHistory = useCallback(() => {
    setSettingsOpen(false);
    setHistoryOpen(true);
  }, []);
  const closeHistory = useCallback(() => {
    setHistoryOpen(false);
  }, []);
  useEffect(() => window.glove.browser.onOpenHistory(openHistory), [openHistory]);

  const setPanelOverlay = useCallback(
    (open: boolean) => {
      setOverlay('panel', open);
    },
    [setOverlay],
  );

  // Busca na página (FEAT-010): Ctrl+F abre, ou devolve o foco ao campo se já está aberta.
  const [findRequest, setFindRequest] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  useEffect(
    () =>
      window.glove.browser.onOpenFind(() => {
        setFindOpen(true);
        setFindRequest((count) => count + 1);
      }),
    [],
  );

  const setDownloadsOverlay = useCallback(
    (open: boolean) => {
      setOverlay('downloads', open);
    },
    [setOverlay],
  );
  const setPopupsOverlay = useCallback(
    (open: boolean) => {
      setOverlay('popups', open);
    },
    [setOverlay],
  );

  useEffect(() => {
    document.title = state.isPrivate ? t.app.privateWindowTitle : t.app.name;
  }, [state.isPrivate]);

  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
  const showNewTabPage = activeTab?.isNewTab ?? true;
  // A busca é da página da aba ativa: trocar de aba fecha a barra (o principal já encerrou).
  const findTarget = activeTab && !activeTab.isNewTab && !activeTab.error ? activeTab.id : null;
  const [findTargetShown, setFindTargetShown] = useState(findTarget);
  if (findTargetShown !== findTarget) {
    setFindTargetShown(findTarget);
    setFindOpen(false);
  }
  const navigate = (address: string) => {
    run(tabs.navigate(address));
  };

  return (
    <div className={state.isPrivate ? 'app private' : 'app'}>
      <header className="chrome">
        <TabStrip
          tabs={state.tabs}
          activeTabId={state.activeTabId}
          isPrivate={state.isPrivate}
          onActivate={(tabId) => {
            run(tabs.activate(tabId));
          }}
          onClose={(tabId) => {
            run(tabs.close(tabId));
          }}
          onMove={(tabId, toIndex) => {
            run(tabs.move(tabId, toIndex));
          }}
          onOpen={() => {
            run(tabs.open());
          }}
        />
        <Toolbar
          activeTab={activeTab}
          onBack={() => {
            run(tabs.goBack());
          }}
          onForward={() => {
            run(tabs.goForward());
          }}
          onReload={() => {
            run(tabs.reload());
          }}
          onStop={() => {
            run(tabs.stop());
          }}
          onHome={() => {
            run(tabs.open());
          }}
          onNavigate={navigate}
          onOpenPrivateWindow={() => {
            run(windows.openPrivate());
          }}
          onOpenSettings={() => {
            setHistoryOpen(false);
            setSettingsOpen(true);
          }}
          onOpenHistory={openHistory}
          findBar={
            findOpen &&
            findTarget !== null && (
              <FindBar
                result={activeTab?.find ?? null}
                focusRequest={findRequest}
                onFind={(text, forward) => {
                  run(tabs.findInPage(text, forward));
                }}
                onClose={() => {
                  setFindOpen(false);
                  run(tabs.stopFindInPage());
                }}
              />
            )
          }
          trailing={
            <>
              <Downloads
                downloads={state.downloads}
                onPause={(id) => {
                  run(downloads.pause(id));
                }}
                onResume={(id) => {
                  run(downloads.resume(id));
                }}
                onCancel={(id) => {
                  run(downloads.cancel(id));
                }}
                onShowInFolder={(id) => {
                  run(downloads.showInFolder(id));
                }}
                onClear={() => {
                  run(downloads.clear());
                }}
                onOpenChange={setDownloadsOverlay}
              />
              <BlockedPopups
                popups={activeTab?.blockedPopups ?? NO_POPUPS}
                onOpenPopup={(index) => {
                  run(tabs.openBlockedPopup(index));
                }}
                onOpenChange={setPopupsOverlay}
              />
              <ProtectionPanel
                blocker={state.blocker}
                pageBlocked={activeTab?.blocked ?? NO_BLOCKS}
                site={activeTab?.site ?? null}
                onToggle={() => {
                  run(blocker.toggle());
                }}
                onToggleSite={() => {
                  run(blocker.toggleSite());
                }}
                onSetFilterUpdates={(enabled) => {
                  run(blocker.setFilterUpdates(enabled));
                }}
                onOpenChange={setPanelOverlay}
              />
            </>
          }
        />
      </header>

      {showNewTabPage && (
        <NewTabPage
          isPrivate={state.isPrivate}
          needsSearchEngine={state.settings.searchEngine === null}
          onNavigate={navigate}
          onChooseSearchEngine={(id) => {
            run(settings.setSearchEngine(id));
          }}
        />
      )}
      {activeTab?.error && !showNewTabPage && (
        <PageError
          error={activeTab.error}
          onRetry={() => {
            navigate(activeTab.error?.url ?? activeTab.url);
          }}
          onContinueInsecure={() => {
            run(tabs.continueInsecure());
          }}
        />
      )}
      {overlay.snapshot && !activeTab?.error && (
        <img className="page-snapshot" src={overlay.snapshot} alt="" aria-hidden="true" />
      )}
      {settingsOpen && (
        <SettingsPage
          settings={state.settings}
          blocker={state.blocker}
          onClose={closeSettings}
          onSetSearchEngine={(id) => {
            run(settings.setSearchEngine(id));
          }}
          onSetResourceProfile={(profile) => {
            run(settings.setResourceProfile(profile));
          }}
          onSetThirdPartyCookies={(block) => {
            run(settings.setThirdPartyCookies(block));
          }}
          onSetAskDownloadLocation={(ask) => {
            run(settings.setAskDownloadLocation(ask));
          }}
          onToggleBlocker={() => {
            run(blocker.toggle());
          }}
          onSetFilterUpdates={(enabled) => {
            run(blocker.setFilterUpdates(enabled));
          }}
          onRemoveException={(site) => {
            run(settings.removeSiteException(site));
          }}
          onRevokePermission={(site, kind) => {
            run(permissions.revoke(site, kind));
          }}
        />
      )}
      {historyOpen && (
        <HistoryPage
          isPrivate={state.isPrivate}
          onClose={closeHistory}
          onOpen={(url) => {
            setHistoryOpen(false);
            navigate(url);
          }}
          onError={toast.showError}
        />
      )}
      {prompt && <PermissionPrompt prompt={prompt} onAnswer={answerPrompt} />}
      {!prompt && protocolPrompt && (
        <ExternalProtocolPrompt prompt={protocolPrompt} onAnswer={answerProtocol} />
      )}
      {toast.message && <Toast message={toast.message} onDismiss={toast.dismiss} />}
    </div>
  );
}
