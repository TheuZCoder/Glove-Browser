import { app, type BrowserWindow, type WebContents } from 'electron';
import { CODEC_FAMILIES, type CodecFamily } from '../../../contracts/video-codecs';
import { CODEC_PROBES, type CodecReport } from '../../domain/media/video-codecs';

const isFamily = (value: unknown): value is CodecFamily =>
  CODEC_FAMILIES.some((family) => family === value);

function reportsOf(value: unknown): CodecReport[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null) return [];
    const { family, powerEfficient } = entry as Record<string, unknown>;
    return isFamily(family) && typeof powerEfficient === 'boolean'
      ? [{ family, powerEfficient }]
      : [];
  });
}

/**
 * Pergunta ao Chromium da UI, uma vez, o que vai para a placa (FEAT-122): `powerEfficient` diz
 * se a decodificação é por hardware. Família que nem toca fica de fora.
 */
async function probe(contents: WebContents): Promise<CodecReport[]> {
  const script = `Promise.all(${JSON.stringify(Object.entries(CODEC_PROBES))}.map(([family, contentType]) =>
    navigator.mediaCapabilities.decodingInfo({ type: 'media-source', video: {
      contentType, width: 1920, height: 1080, bitrate: 4000000, framerate: 30 } })
      .then((info) => info.supported ? [{ family, powerEfficient: info.powerEfficient }] : [])
      .catch(() => []))).then((lists) => lists.flat())`;
  return reportsOf(await contents.executeJavaScript(script));
}

/** Na primeira janela do navegador que carregar, pergunta e entrega o resultado. */
export function probeVideoCodecsOnce(onReports: (reports: CodecReport[]) => void): void {
  app.once('browser-window-created', (_event, window: BrowserWindow) => {
    window.webContents.once('did-finish-load', () => {
      probe(window.webContents).then(onReports, () => undefined);
    });
  });
}
