import type { BrowserState } from './browser-state';
import type { Result } from './result';

export type Unsubscribe = () => void;
type Command = () => Promise<Result<void>>;

/** API exposta pelo preload em `window.glove`. Nunca expõe `ipcRenderer` genérico. */
export type GloveAPI = {
  browser: {
    getState(): Promise<Result<BrowserState>>;
    onStateChanged(callback: (state: BrowserState) => void): Unsubscribe;
    onFocusAddress(callback: () => void): Unsubscribe;
  };
  tabs: {
    open(address?: string): Promise<Result<void>>;
    activate(tabId: number): Promise<Result<void>>;
    close(tabId: number): Promise<Result<void>>;
    navigate(address: string): Promise<Result<void>>;
    goBack: Command;
    goForward: Command;
    reload: Command;
    stop: Command;
  };
  blocker: {
    toggle: Command;
  };
};
