import type { BrowserWindow } from 'electron';
import type { BrowserState } from '../../contracts/browser-state';
import type { EventChannel } from '../../contracts/channels';
import type { DownloadList } from '../application/download-list';
import type { ProtectionScope } from '../application/ports';
import type { StatePublisher } from '../application/state-publisher';
import type { TabManager } from '../application/tab-manager';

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
