import { desktopCapturer, webContents, type Session, type WebContents } from 'electron';
import type { ScreenShareSource } from '../../../contracts/screen-share';
import type { ScreenShareService } from '../../application/screen-share-service';
import { siteOf } from '../../domain/blocker/site';

/** Miniaturas pequenas: o diálogo mostra várias, e elas só existem enquanto ele está aberto. */
const THUMBNAIL_SIZE = { width: 240, height: 135 };
const THUMBNAIL_JPEG_QUALITY = 70;

/** Telas e janelas do sistema, telas primeiro, com miniatura em JPEG (FEAT-160). */
export async function listCaptureSources(): Promise<ScreenShareSource[]> {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: THUMBNAIL_SIZE,
  });
  return sources.map(({ id, name, thumbnail }) => ({
    id,
    name,
    kind: id.startsWith('screen:') ? 'screen' : 'window',
    thumbnail: thumbnail.isEmpty()
      ? ''
      : `data:image/jpeg;base64,${thumbnail.toJPEG(THUMBNAIL_JPEG_QUALITY).toString('base64')}`,
  }));
}

/**
 * Responde aos pedidos de `getDisplayMedia` da sessão (FEAT-160). Só o documento principal de
 * uma aba pode pedir, e o usuário escolhe no diálogo; na janela Tor, sempre negado (a tela
 * pode mostrar quem a pessoa é). O som do computador vai como `loopback`, só no Windows.
 */
export function installScreenCapture(
  session: Session,
  tor: boolean,
  screenShare: ScreenShareService,
): void {
  const watched = new WeakSet<WebContents>();
  const watch = (contents: WebContents) => {
    if (watched.has(contents)) return;
    watched.add(contents);
    const { id } = contents;
    contents.on('did-start-navigation', (details) => {
      if (details.isMainFrame && !details.isSameDocument) screenShare.resetTab(id);
    });
    contents.once('destroyed', () => {
      screenShare.resetTab(id);
    });
  };

  session.setDisplayMediaRequestHandler((request, callback) => {
    const { frame } = request;
    const contents = frame?.parent === null ? webContents.fromFrame(frame) : undefined;
    const site = frame ? siteOf(frame.url) : null;
    if (tor || !contents || site === null || !request.videoRequested) {
      callback(null);
      return;
    }
    watch(contents);
    screenShare
      .request({ contentsId: contents.id, site, audioRequested: request.audioRequested })
      .then(
        (choice) => {
          if (!choice) {
            callback(null);
            return;
          }
          const video = { id: choice.source.id, name: choice.source.name };
          callback(choice.audio ? { video, audio: 'loopback' } : { video });
        },
        () => {
          callback(null);
        },
      );
  });
}
