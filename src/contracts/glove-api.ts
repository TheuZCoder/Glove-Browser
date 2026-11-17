import type { BrowserState } from './browser-state';
import type { OverlayResult } from './channels';
import type { PermissionAnswer } from './permissions';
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
    /** Liga ou desliga a proteção só no site da aba ativa (FEAT-002). */
    toggleSite: Command;
    /** Liga ou desliga a atualização automática das listas de filtros (FEAT-003). */
    setFilterUpdates(enabled: boolean): Promise<Result<void>>;
  };
  windows: {
    /** Abre uma janela privada, com sessão em memória (FEAT-004). */
    openPrivate: Command;
  };
  permissions: {
    /** Responde ao diálogo de permissão da aba ativa (FEAT-006). */
    answer(promptId: number, answer: PermissionAnswer): Promise<Result<void>>;
  };
  ui: {
    /** Avisa que um painel cobre (ou deixou de cobrir) a área da página. */
    setOverlay(open: boolean): Promise<Result<OverlayResult>>;
  };
};
