import { EventChannel } from '../../contracts/channels';
import { executeBrowserCommand } from '../application/browser-commands';
import { commandForKey, type KeyInput } from '../domain/shortcuts';
import { showInUi, type BrowserRuntime } from './runtime';

/** O que um atalho pode pedir fora da janela em que foi apertado. */
export type KeyInputActions = {
  openPrivateWindow: () => void;
  toggleBookmark: (runtime: BrowserRuntime) => void;
  togglePresenting: () => void;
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
    openPrivateWindow: actions.openPrivateWindow,
    openFindBar: show(EventChannel.openFind),
    openHistory: show(EventChannel.openHistory),
    toggleBookmark: () => {
      actions.toggleBookmark(runtime);
    },
    openBookmarks: show(EventChannel.openBookmarks),
    openTaskManager: show(EventChannel.openTaskManager),
    togglePresenting: actions.togglePresenting,
    toggleFullScreen: () => {
      const { window } = runtime;
      if (!window.isDestroyed()) window.setFullScreen(!window.isFullScreen());
    },
  });
  return true;
}
