import type { BrowserState, TabState } from '../../contracts/browser-state';
import type { GloveError } from '../../contracts/result';
import { FossilView } from '../features/fossil/FossilView';
import { NewTabPage } from '../features/new-tab/NewTabPage';
import { PageError } from '../features/page-error/PageError';
import type { useCommand } from '../shared/use-command';

type PageAreaProps = {
  state: BrowserState;
  activeTab: TabState | undefined;
  /** Foto da página enquanto um painel ocupa a área dela (BUG-001). */
  snapshot: string | null;
  run: ReturnType<typeof useCommand>;
  onNavigate: (address: string) => void;
  onError: (error: GloveError) => void;
};

/** O que ocupa a área da página quando a página nativa não está nela. */
type PageAreaContent = 'new-tab' | 'error' | 'fossil' | 'page';

function contentOf(tab: TabState | undefined): PageAreaContent {
  if (!tab || tab.isNewTab) return 'new-tab';
  if (tab.error) return 'error';
  // Cópia leve da aba suspensa (FEAT-052).
  if (tab.isSuspended && tab.hasFossil) return 'fossil';
  return 'page';
}

/** O que a UI desenha na área da página: nova guia, erro, cópia da aba ou a foto da página. */
export function PageArea(props: PageAreaProps) {
  const { activeTab, snapshot, run, onNavigate, onError } = props;
  const { tabs } = window.glove;
  const content = contentOf(activeTab);
  return (
    <>
      {content === 'new-tab' && <NewTab {...props} />}
      {content === 'error' && activeTab?.error && (
        <PageError
          error={activeTab.error}
          onRetry={() => {
            if (activeTab.error) onNavigate(activeTab.error.url);
          }}
          onContinueInsecure={() => {
            run(tabs.continueInsecure());
          }}
          onBack={() => {
            run(activeTab.canGoBack ? tabs.goBack() : tabs.close(activeTab.id));
          }}
        />
      )}
      {content === 'fossil' && activeTab && (
        <FossilView
          key={activeTab.id}
          onWake={() => {
            run(tabs.reload());
          }}
          onError={onError}
        />
      )}
      {snapshot && content !== 'error' && content !== 'fossil' && (
        <img className="page-snapshot" src={snapshot} alt="" aria-hidden="true" />
      )}
    </>
  );
}

function NewTab({ state, run, onNavigate, onError }: PageAreaProps) {
  return (
    <NewTabPage
      isPrivate={state.isPrivate}
      tor={state.tor}
      onRetryTor={() => {
        run(window.glove.tor.retry());
      }}
      needsSearchEngine={state.settings.searchEngine === null}
      onNavigate={onNavigate}
      onChooseSearchEngine={(id) => {
        run(window.glove.settings.setSearchEngine(id));
      }}
      onError={onError}
    />
  );
}
