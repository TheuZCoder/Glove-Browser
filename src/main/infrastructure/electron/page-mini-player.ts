import type { WebContents, WebFrameMain } from 'electron';
import { MINI_PLAYER_CHANNEL, type MiniPlayerState } from '../../../contracts/mini-player';
import {
  frameToFloat,
  frameVideosOf,
  miniPlayerStateOf,
  type FrameVideos,
} from '../../domain/media/mini-player';

/**
 * Modo mini (FEAT-125) sobre o picture-in-picture do Chromium: a janelinha flutuante usa o mesmo
 * processo e o mesmo decodificador da aba, sem página nem processo a mais. Os scripts rodam em
 * cada quadro da página (o vídeo do YouTube incorporado fica num iframe), no mundo da página,
 * porque o Electron só roda em mundo isolado no quadro principal. O que voltam é conferido.
 */

/** Vídeos com imagem: tocando primeiro, depois pausados, cada grupo do maior para o menor. */
const VIDEOS = `[...document.querySelectorAll('video')]
  .filter((video) => video.readyState >= 2 && video.videoWidth > 0)
  .map((video) => {
    const box = video.getBoundingClientRect();
    return { video, playing: !video.paused && !video.ended, area: Math.max(box.width * box.height, 1) };
  })
  .sort((a, b) => Number(b.playing) - Number(a.playing) || b.area - a.area)`;

const REPORT = `(() => {
  const videos = ${VIDEOS};
  const largest = (playing) => videos.find((entry) => entry.playing === playing)?.area ?? 0;
  return { playing: largest(true), paused: largest(false), floating: document.pictureInPictureElement !== null };
})()`;

/** O site pode ter proibido (`disablePictureInPicture`); quem decide é o usuário. */
const OPEN = `(() => {
  const chosen = ${VIDEOS}[0];
  if (!chosen) return false;
  chosen.video.disablePictureInPicture = false;
  return chosen.video.requestPictureInPicture().then(() => true, () => false);
})()`;

const CLOSE = `document.pictureInPictureElement ? document.exitPictureInPicture().then(() => true, () => false) : false`;

/** Página congelada ou travada não responde; o modo mini não espera por ela. */
const FRAME_TIMEOUT_MS = 1_500;

function runIn(frame: WebFrameMain, code: string, userGesture = false): Promise<unknown> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(resolve, FRAME_TIMEOUT_MS, null);
  });
  const run = frame.executeJavaScript(code, userGesture).catch(() => null);
  return Promise.race([run, timeout]).finally(() => {
    clearTimeout(timer);
  });
}

function framesOf(contents: WebContents): WebFrameMain[] {
  if (contents.isDestroyed()) return [];
  return contents.mainFrame.framesInSubtree.filter((frame) => !frame.isDestroyed());
}

async function reportsOf(frames: readonly WebFrameMain[]): Promise<(FrameVideos | null)[]> {
  const reports = await Promise.all(frames.map((frame) => runIn(frame, REPORT)));
  return reports.map(frameVideosOf);
}

/** O estado do modo mini da página agora. */
export async function readMiniPlayer(contents: WebContents): Promise<MiniPlayerState> {
  return miniPlayerStateOf(await reportsOf(framesOf(contents)));
}

/**
 * Põe o vídeo principal da página no modo mini, como se o usuário tivesse clicado nele: o
 * Chromium só abre a janelinha depois de um gesto. Devolve se abriu.
 */
export async function openMiniPlayer(contents: WebContents): Promise<boolean> {
  const frames = framesOf(contents);
  const chosen = frameToFloat(await reportsOf(frames));
  const frame = chosen === null ? undefined : frames[chosen];
  if (!frame || frame.isDestroyed()) return false;
  return (await runIn(frame, OPEN, true)) === true;
}

/** Devolve o vídeo à página, em qualquer quadro em que ele esteja flutuando. */
export async function closeMiniPlayer(contents: WebContents): Promise<void> {
  await Promise.all(framesOf(contents).map((frame) => runIn(frame, CLOSE)));
}

/**
 * Acompanha o modo mini da página sem consultar de tempos em tempos: só quando um vídeo começa
 * ou para, ou quando o script das abas avisa que a janelinha abriu ou fechou. Consultas que
 * chegam juntas viram uma só. Devolve a consulta, para quem abriu ou fechou conferir na hora.
 */
export function followMiniPlayer(
  contents: WebContents,
  report: (state: MiniPlayerState) => void,
): () => void {
  let running = false;
  let again = false;
  const check = (): void => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    void readMiniPlayer(contents).then((state) => {
      running = false;
      if (!contents.isDestroyed()) report(state);
      if (again) {
        again = false;
        check();
      }
    });
  };
  contents.on('media-started-playing', check);
  contents.on('media-paused', check);
  // Só o quadro principal tem o script das abas; o aviso não traz dado nenhum.
  contents.ipc.on(MINI_PLAYER_CHANNEL, (event) => {
    if (event.senderFrame === contents.mainFrame) check();
  });
  return check;
}
