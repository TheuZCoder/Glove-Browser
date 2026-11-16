import type { BrowserCommand } from '../domain/shortcuts';
import type { TabManager } from './tab-manager';

export type BrowserCommandDependencies = {
  tabs: Pick<TabManager, 'open' | 'closeActive' | 'reload' | 'goBack' | 'goForward'>;
  focusAddressBar: () => void;
};

/** Executa o comando de um atalho de teclado. */
export function executeBrowserCommand(
  command: BrowserCommand,
  { tabs, focusAddressBar }: BrowserCommandDependencies,
): void {
  switch (command) {
    case 'focus-address':
      focusAddressBar();
      return;
    case 'open-tab':
      tabs.open();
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
  }
}
