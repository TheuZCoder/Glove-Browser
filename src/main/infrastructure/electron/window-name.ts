import { ipcMain, type IpcMainEvent } from 'electron';
import { WINDOW_NAME_CHANNELS } from '../../../contracts/window-name';
import type { WindowNameSites } from '../../domain/window-name';

/** Maior endereço aceito da página (o mesmo teto do Chromium para URLs exibidas). */
const MAX_URL_LENGTH = 2 * 1024 * 1024;

function fromMainFrame(event: IpcMainEvent): boolean {
  return event.senderFrame !== null && event.senderFrame === event.sender.mainFrame;
}

/**
 * Responde ao script das abas (FEAT-114). A página fica parada até a resposta: todo caminho
 * responde. O site vem do endereço que o próprio Chromium dá ao quadro, não do que o script diz.
 */
export function listenWindowName(sites: WindowNameSites): void {
  const watched = new WeakSet<IpcMainEvent['sender']>();
  ipcMain.on(WINDOW_NAME_CHANNELS.start, (event) => {
    let forget = false;
    if (fromMainFrame(event)) {
      const contents = event.sender;
      const url = event.senderFrame?.url ?? '';
      if (!watched.has(contents)) {
        watched.add(contents);
        const { id } = contents;
        contents.once('destroyed', () => {
          sites.forget(id);
        });
      }
      if (url.length <= MAX_URL_LENGTH) forget = sites.enter(contents.id, url);
    }
    event.returnValue = forget;
  });
}
