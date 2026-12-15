import { SplitDivider } from '../features/split/SplitDivider';
import { Toast } from '../features/toast/Toast';
import { useToast } from '../features/toast/use-toast';
import { useCommand } from '../shared/use-command';
import { usePageOverlay } from '../shared/use-page-overlay';
import { BrowserChrome } from './BrowserChrome';
import { FullPageView } from './FullPageView';
import { PageArea } from './PageArea';
import { PagePrompts } from './PagePrompts';
import { useChromeHeight } from '../features/bookmarks-bar/use-bookmarks-bar';
import { useBrowserState } from './use-browser-state';
import { useFindBar } from './use-find-bar';
import { useFullPage } from './use-full-page';
import { useWindowTitle } from './use-window-title';

/** Layout da UI do navegador. Só compõe as partes e liga as ações a `window.glove`. */
export default function App() {
  const toast = useToast();
  const state = useBrowserState(toast.showError);
  const run = useCommand(toast.showError);
  const { snapshot, beside, setOverlay } = usePageOverlay(toast.showError);
  const { fullPage, settingsAt, setFullPage, closeFullPage } = useFullPage(setOverlay);
  const isTor = state.tor !== null;
  useWindowTitle(state.isPrivate, isTor);
  useChromeHeight(state.settings.bookmarksBar);
  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
  const find = useFindBar(activeTab);
  const navigate = (address: string) => {
    run(window.glove.tabs.navigate(address));
  };

  return (
    <div className={appClassOf(state.isPrivate, isTor, beside)}>
      <BrowserChrome
        state={state}
        activeTab={activeTab}
        run={run}
        onNavigate={navigate}
        onShowPage={setFullPage}
        setOverlay={setOverlay}
        find={find}
      />
      <PageArea
        state={state}
        activeTab={activeTab}
        snapshot={snapshot}
        run={run}
        onNavigate={navigate}
        onError={toast.showError}
      />
      {state.split && fullPage === null && snapshot === null && (
        <SplitDivider split={state.split} beside={beside} run={run} />
      )}
      {fullPage !== null && (
        <FullPageView
          page={fullPage}
          settingsAt={settingsAt}
          state={state}
          run={run}
          onError={toast.showError}
          onNavigate={navigate}
          onShow={setFullPage}
          onClose={closeFullPage}
        />
      )}
      <PagePrompts
        permissionPrompt={state.permissionPrompt}
        screenSharePrompt={state.screenSharePrompt}
        protocolPrompt={state.externalProtocolPrompt}
        run={run}
        setOverlay={setOverlay}
      />
      {toast.message && <Toast message={toast.message} onDismiss={toast.dismiss} />}
    </div>
  );
}

/** Classes da raiz: janela privada, Tor e painel da barra ao lado da página (FEAT-075). */
function appClassOf(isPrivate: boolean, isTor: boolean, beside: boolean): string {
  const classes = ['app'];
  if (isPrivate) classes.push('private');
  if (isPrivate && isTor) classes.push('tor');
  if (beside) classes.push('beside-panel');
  return classes.join(' ');
}
