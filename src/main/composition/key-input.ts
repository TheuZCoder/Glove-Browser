import { EventChannel } from '../../contracts/channels';
import { executeBrowserCommand } from '../application/browser-commands';
import { commandForKey, type KeyInput } from '../domain/shortcuts';
import { outputPageOf, printPage, savePage } from '../infrastructure/electron/page-output';
import { capturePage, capturable } from './page-capture';
import { showInUi, type BrowserRuntime } from './runtime';

/** O que um atalho pode pedir fora da janela em que foi apertado. */
export type KeyInputActions = {
  /** Ctrl+N (FEAT-148) e Ctrl+Shift+N: uma janela nova, normal ou privada. */
  openWindow: (scope: 'normal' | 'private') => void;
  toggleBookmark: (runtime: BrowserRuntime) => void;
  togglePresenting: () => void;
  /** Alt+Shift+G (FEAT-151). */
  toggleGameMode: () => void;
  /** Ctrl+Shift+B (FEAT-162). */
  toggleBookmarksBar: () => void;
  /** Ctrl+Shift+G (FEAT-120). */
  saveTabs: (runtime: BrowserRuntime) => void;
  /** Ctrl+Shift+T sem aba fechada na janela (FEAT-148). */
  reopenClosedWindow: (runtime: BrowserRuntime) => void;
};

/** Executa o atalho da tecla, se houver; devolve se a tecla foi usada. */
export function handleKeyInput(
  runtime: BrowserRuntime,
  input: KeyInput,
  actions: KeyInputActions,
): boolean {
  const command = commandForKey(input);
  if (!command) return false;
  // Com a página parada, o Esc é da página (FEAT-087).
  if (command === 'stop-loading' && !runtime.tabs.activeIsLoading) return false;
  const show = (channel: (typeof EventChannel)[keyof typeof EventChannel]) => () => {
    showInUi(runtime, channel);
  };
  executeBrowserCommand(command, {
    tabs: runtime.tabs,
    focusAddressBar: show(EventChannel.focusAddress),
    openWindow: () => {
      actions.openWindow('normal');
    },
    openPrivateWindow: () => {
      actions.openWindow('private');
    },
    openFindBar: show(EventChannel.openFind),
    openHistory: show(EventChannel.openHistory),
    toggleBookmark: () => {
      actions.toggleBookmark(runtime);
    },
    openBookmarks: show(EventChannel.openBookmarks),
    openTaskManager: show(EventChannel.openTaskManager),
    saveTabs: () => {
      actions.saveTabs(runtime);
    },
    reopenClosedWindow: () => {
      actions.reopenClosedWindow(runtime);
    },
    openTabSearch: show(EventChannel.openTabSearch),
    openDownloads: show(EventChannel.openDownloads),
    openClearData: show(EventChannel.openClearData),
    togglePresenting: actions.togglePresenting,
    toggleGameMode: actions.toggleGameMode,
    toggleBookmarksBar: actions.toggleBookmarksBar,
    printPage: () => {
      const page = outputPageOf(runtime.tabs.activeContentsId());
      if (page) printPage(page);
    },
    savePage: () => {
      const page = outputPageOf(runtime.tabs.activeContentsId());
      if (page) savePage(page);
    },
    capturePage: () => {
      const page = outputPageOf(runtime.tabs.activeContentsId());
      if (page && capturable(runtime, page.getURL())) void capturePage(page, 'visible');
    },
    toggleFullScreen: () => {
      const { window } = runtime;
      if (!window.isDestroyed()) window.setFullScreen(!window.isFullScreen());
    },
  });
  return true;
}
