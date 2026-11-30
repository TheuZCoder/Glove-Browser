import type { WebContents } from 'electron';
import type { TabViewEvents } from '../../application/ports';

/** Código do Chromium para navegação cancelada (comum em redirects); não é erro para o usuário. */
const ERR_ABORTED = -3;

/** Repassa ao gerenciador o que a página informa: título, carregamento, navegação e busca. */
export function forwardPageEvents(contents: WebContents, events: TabViewEvents): void {
  contents.on('page-title-updated', (_event, title) => {
    events.onTitleChanged(title);
  });
  contents.on('did-start-loading', () => {
    events.onLoadingStarted();
  });
  contents.on('did-stop-loading', () => {
    events.onLoadingStopped();
  });
  contents.on('did-navigate', () => {
    events.onNavigated();
  });
  contents.on('did-navigate-in-page', () => {
    events.onNavigated();
  });
  contents.on('did-start-navigation', (details) => {
    if (details.isMainFrame) {
      events.onDocumentNavigationStarted({ isSameDocument: details.isSameDocument });
    }
  });
  contents.on('focus', () => {
    events.onFocused();
  });
  contents.on('page-favicon-updated', (_event, favicons) => {
    events.onFaviconsFound(favicons);
  });
  contents.on('found-in-page', (_event, result) => {
    events.onFindResult({ activeMatch: result.activeMatchOrdinal, matches: result.matches });
  });
  contents.on('did-fail-load', (...[, code, description, validatedUrl, isMainFrame]) => {
    if (code === ERR_ABORTED || !isMainFrame) return;
    events.onLoadFailed(validatedUrl, description);
  });
}
