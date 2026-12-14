import type { BrowserWindow } from 'electron';
import type { BrowserState } from '../../contracts/browser-state';
import type { EventChannel } from '../../contracts/channels';
import type { DownloadList } from '../application/download-list';
import type { ProtectionScope } from '../application/ports';
import type { StatePublisher } from '../application/state-publisher';
import type { TabManager } from '../application/tab-manager';
import { isMainFrame, type IpcFrame, type IpcSender } from '../ipc/router';

/** Uma janela do navegador: a UI, as abas dela e a sessão em que as abas navegam. */
export type BrowserRuntime = {
  window: BrowserWindow;
  tabs: TabManager;
  publisher: StatePublisher<BrowserState>;
  scope: ProtectionScope;
  /** Downloads da sessão da janela: compartilhada pelas normais, própria em cada privada. */
  downloads: DownloadList;
  /** Janela privada que sai pela rede Tor (FEAT-035). */
  tor: boolean;
  /** As páginas da janela: reposicionadas quando a barra de favoritos aparece ou some (FEAT-162). */
  surface: { relayout(): void };
};

/** Como abrir uma janela do navegador: Tor, já com um endereço, ou com o link em quarentena. */
export type WindowOptions = {
  tor?: boolean;
  address?: string | undefined;
  quarantined?: boolean | undefined;
};

/** Traz a janela para a frente, mesmo minimizada (FEAT-058, FEAT-138). */
export function bringToFront({ window }: Pick<BrowserRuntime, 'window'>): void {
  if (window.isDestroyed()) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

/** Pede à UI da janela para abrir algo (barra de endereço, busca, uma página) e dá o foco a ela. */
export function showInUi(
  { window }: BrowserRuntime,
  channel: (typeof EventChannel)[keyof typeof EventChannel],
): void {
  if (window.isDestroyed()) return;
  window.webContents.focus();
  window.webContents.send(channel);
}

/** Só a UI de uma janela aberta, no quadro principal, fala com o processo principal (RNF-SEG-03). */
export function isTrustedUiSender(
  runtimes: ReadonlyMap<number, BrowserRuntime>,
): (sender: IpcSender, frame: IpcFrame | null) => boolean {
  return (sender, frame) => {
    const window = runtimes.get(sender.id)?.window;
    return Boolean(
      window && !window.isDestroyed() && isMainFrame(frame, window.webContents.mainFrame),
    );
  };
}
