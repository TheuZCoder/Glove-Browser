import type { BrowserCommand } from '../domain/shortcuts';
import type { TabManager } from './tab-manager';

export type BrowserCommandDependencies = {
  tabs: Pick<
    TabManager,
    | 'open'
    | 'closeActive'
    | 'reload'
    | 'goBack'
    | 'goForward'
    | 'activateNext'
    | 'moveActive'
    | 'reopenClosed'
  >;
  focusAddressBar: () => void;
  openPrivateWindow: () => void;
  /** Abre (ou foca) a barra de busca na página (FEAT-010). */
  openFindBar: () => void;
  /** Abre a página de histórico (FEAT-019). */
  openHistory: () => void;
};

/** Executa o comando de um atalho de teclado. */
export function executeBrowserCommand(
  command: BrowserCommand,
  {
    tabs,
    focusAddressBar,
    openPrivateWindow,
    openFindBar,
    openHistory,
  }: BrowserCommandDependencies,
): void {
  switch (command) {
    case 'focus-address':
      focusAddressBar();
      return;
    case 'open-tab':
      tabs.open();
      return;
    case 'open-private-window':
      openPrivateWindow();
      return;
    case 'close-active-tab':
      tabs.closeActive();
      return;
    case 'reload':
      tabs.reload();
      return;
    case 'go-back':
      tabs.goBack();
      return;
    case 'go-forward':
      tabs.goForward();
      return;
    case 'find-in-page':
      openFindBar();
      return;
    case 'next-tab':
      tabs.activateNext(1);
      return;
    case 'previous-tab':
      tabs.activateNext(-1);
      return;
    case 'move-tab-left':
      tabs.moveActive(-1);
      return;
    case 'move-tab-right':
      tabs.moveActive(1);
      return;
    case 'reopen-closed-tab':
      tabs.reopenClosed();
      return;
    case 'open-history':
      openHistory();
      return;
  }
}
