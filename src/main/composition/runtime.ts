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
};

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
