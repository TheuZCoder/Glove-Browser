import type { Session } from 'electron';
import type { DietResponse } from '../../application/page-diet';
import { siteOf } from '../../domain/blocker/site';
import { responseBytes } from '../../domain/resources/page-diet';

const WEB_URLS = { urls: ['http://*/*', 'https://*/*'] };

/**
 * Ouve (ou para, com `null`) as respostas que chegam às páginas da sessão, com o peso de cada
 * uma (FEAT-059). Só leitura: `onCompleted` não segura o pedido. As sessões de página não têm
 * outro ouvinte desse evento.
 */
export function watchPageWeight(
  session: Session,
  received: ((response: DietResponse) => void) | null,
): void {
  if (!received) {
    session.webRequest.onCompleted(null);
    return;
  }
  session.webRequest.onCompleted(WEB_URLS, (details) => {
    if (details.webContentsId === undefined) return;
    const mainFrame = details.resourceType === 'mainFrame';
    received({
      contentsId: details.webContentsId,
      bytes: responseBytes(details.responseHeaders, details.fromCache),
      mainFrame,
      site: mainFrame ? siteOf(details.url) : null,
    });
  });
}
