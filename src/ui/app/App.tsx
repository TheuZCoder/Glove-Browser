import { useCallback, useEffect } from 'react';
import type { PermissionAnswer } from '../../contracts/permissions';
import { NewTabPage } from '../features/new-tab/NewTabPage';
import { PageError } from '../features/page-error/PageError';
import { PermissionPrompt } from '../features/permission-prompt/PermissionPrompt';
import { ProtectionPanel } from '../features/protection-panel/ProtectionPanel';
import { TabStrip } from '../features/tabs/TabStrip';
import { Toast } from '../features/toast/Toast';
import { useToast } from '../features/toast/use-toast';
import { Toolbar } from '../features/toolbar/Toolbar';
import { useCommand } from '../shared/use-command';
import { t } from '../i18n';
import { usePageOverlay } from '../shared/use-page-overlay';
import { useBrowserState } from './use-browser-state';

const NO_BLOCKS = { ads: 0, trackers: 0 } as const;

/** Layout da UI do navegador. Só compõe as features e liga as ações a `window.glove`. */
export default function App() {
  const toast = useToast();
  const state = useBrowserState(toast.showError);
  const run = useCommand(toast.showError);
  const overlay = usePageOverlay(toast.showError);
  const { tabs, blocker, windows, permissions } = window.glove;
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
  const setPanelOverlay = useCallback(
    (open: boolean) => {
      setOverlay('panel', open);
    },
    [setOverlay],
  );

  useEffect(() => {
    document.title = state.isPrivate ? t.app.privateWindowTitle : t.app.name;
  }, [state.isPrivate]);

  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
  const showNewTabPage = activeTab?.isNewTab ?? true;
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
          trailing={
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
          }
        />
      </header>

      {showNewTabPage && <NewTabPage isPrivate={state.isPrivate} onNavigate={navigate} />}
      {activeTab?.error && !showNewTabPage && (
        <PageError
          error={activeTab.error}
          onRetry={() => {
            navigate(activeTab.error?.url ?? activeTab.url);
          }}
        />
      )}
      {overlay.snapshot && !activeTab?.error && (
        <img className="page-snapshot" src={overlay.snapshot} alt="" aria-hidden="true" />
      )}
      {prompt && <PermissionPrompt prompt={prompt} onAnswer={answerPrompt} />}
      {toast.message && <Toast message={toast.message} onDismiss={toast.dismiss} />}
    </div>
  );
}
