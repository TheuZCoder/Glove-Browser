import type { WebContents } from 'electron';

/** A parte da página que a captura usa; um teste troca por uma falsa. */
export type CapturePage = Pick<
  WebContents,
  'isDestroyed' | 'capturePage' | 'getURL' | 'downloadURL' | 'debugger'
>;
import { siteOf } from '../../domain/blocker/site';
import {
  captureFileName,
  fullPageClip,
  type CaptureMode,
} from '../../domain/page-capture/page-capture';

/** O nome que cada captura vai ter no gerenciador de downloads, pelo endereço `data:` dela. */
const pendingNames = new Map<string, string>();

/** O nome da captura que virou este download; `null` para qualquer outro download. */
export function captureNameOf(url: string): string | null {
  const name = pendingNames.get(url) ?? null;
  pendingNames.delete(url);
  return name;
}

type LayoutMetrics = { cssContentSize?: { width: number; height: number } };

/**
 * A página inteira pelo protocolo do DevTools (`Page.captureScreenshot` além da área visível).
 * O depurador fica preso só durante a captura e sai logo depois, dê certo ou não. Se outro já
 * está preso (o DevTools aberto), fica a área visível.
 */
async function fullPagePng(page: CapturePage): Promise<string | null> {
  const { debugger: devtools } = page;
  if (devtools.isAttached()) return null;
  devtools.attach('1.3');
  try {
    const metrics = (await devtools.sendCommand('Page.getLayoutMetrics')) as LayoutMetrics;
    const size = metrics.cssContentSize;
    if (!size) return null;
    const shot = (await devtools.sendCommand('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: fullPageClip(size.width, size.height),
    })) as { data?: string };
    return shot.data ?? null;
  } finally {
    if (devtools.isAttached()) devtools.detach();
  }
}

/**
 * Capturar a página (FEAT-110): o PNG vai pelo gerenciador de downloads, com a mesma pergunta
 * de onde salvar dos outros downloads. Nada vai à rede: o endereço é `data:`. Devolve `false`
 * se não deu para capturar.
 */
export async function capturePage(page: CapturePage, mode: CaptureMode): Promise<boolean> {
  if (page.isDestroyed()) return false;
  let png = mode === 'full' ? await fullPagePng(page).catch(() => null) : null;
  if (png === null) {
    const image = await page.capturePage();
    if (image.isEmpty()) return false;
    png = image.toPNG().toString('base64');
  }
  if (page.isDestroyed()) return false;
  const url = `data:image/png;base64,${png}`;
  pendingNames.set(url, captureFileName(siteOf(page.getURL()), new Date()));
  page.downloadURL(url);
  return true;
}
