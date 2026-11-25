import type { BrowserState, TabState } from '../../contracts/browser-state';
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
};

/** O que a UI desenha na área da página: nova guia, página de erro ou a foto da página. */
export function PageArea({ state, activeTab, snapshot, run, onNavigate }: PageAreaProps) {
  const { tabs, settings } = window.glove;
  const showNewTabPage = activeTab?.isNewTab ?? true;
  const error = showNewTabPage ? null : (activeTab?.error ?? null);
  return (
    <>
      {showNewTabPage && (
        <NewTabPage
          isPrivate={state.isPrivate}
          tor={state.tor}
          onRetryTor={() => {
            run(window.glove.tor.retry());
          }}
          needsSearchEngine={state.settings.searchEngine === null}
          onNavigate={onNavigate}
          onChooseSearchEngine={(id) => {
            run(settings.setSearchEngine(id));
          }}
        />
      )}
      {error && (
        <PageError
          error={error}
          onRetry={() => {
            onNavigate(error.url);
          }}
          onContinueInsecure={() => {
            run(tabs.continueInsecure());
          }}
        />
      )}
      {snapshot && !activeTab?.error && (
        <img className="page-snapshot" src={snapshot} alt="" aria-hidden="true" />
      )}
    </>
  );
}
