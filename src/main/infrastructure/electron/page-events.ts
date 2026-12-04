import type { WebContents } from 'electron';
import type { TabViewEvents } from '../../application/ports';

/** Código do Chromium para navegação cancelada (comum em redirects); não é erro para o usuário. */
const ERR_ABORTED = -3;

/**
 * Carregamento da aba = carregamento do documento principal (FEAT-128). O Chromium dispara
 * `did-start-loading` e `did-stop-loading` também quando só um quadro carrega ou troca o endereço
 * sem recarregar (um carrossel com `history.replaceState` faz isso 20 vezes por segundo): cada
 * par acordava a aba inteira, o histórico e a UI. Esse par é ignorado. Se o documento principal
 * começar a navegar no meio dele, a aba passa a carregar e o fim volta a valer.
 */
function forwardMainFrameLoading(contents: WebContents, events: TabViewEvents): void {
  let frameOnlyLoad = false;
  contents.on('did-start-loading', () => {
    frameOnlyLoad = !contents.isLoadingMainFrame();
    if (!frameOnlyLoad) events.onLoadingStarted();
  });
  contents.on('did-start-navigation', (details) => {
    if (!frameOnlyLoad || !details.isMainFrame || details.isSameDocument) return;
    frameOnlyLoad = false;
    events.onLoadingStarted();
  });
  contents.on('did-stop-loading', () => {
    if (frameOnlyLoad) frameOnlyLoad = false;
    else events.onLoadingStopped();
  });
}

/** Repassa ao gerenciador o que a página informa: título, carregamento, navegação e busca. */
export function forwardPageEvents(contents: WebContents, events: TabViewEvents): void {
  forwardMainFrameLoading(contents, events);
  contents.on('page-title-updated', (_event, title) => {
    events.onTitleChanged(title);
  });
  contents.on('did-navigate', () => {
    events.onNavigated();
  });
  // FEAT-128: o Electron avisa a navegação sem recarregar de qualquer quadro. A de um quadro
  // (carrossel, anúncio, widget) não muda o endereço da aba: só a do documento principal conta.
  contents.on('did-navigate-in-page', (_event, _url, isMainFrame) => {
    if (isMainFrame) events.onNavigated();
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
