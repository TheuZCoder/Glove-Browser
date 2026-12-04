import type { OnHeadersReceivedListenerDetails, Session } from 'electron';
import { onionLocationOf } from '../../domain/onion-location';
import { requestGateOf } from './request-gate';

/** Valor de um cabeçalho da resposta, sem diferença de maiúsculas. */
export function headerOf(
  headers: Record<string, string[]> | undefined,
  name: string,
): string | undefined {
  const wanted = name.toLowerCase();
  for (const [key, values] of Object.entries(headers ?? {})) {
    if (key.toLowerCase() === wanted) return values[0];
  }
  return undefined;
}

/** O endereço `.onion` anunciado pela página principal, se houver (FEAT-116). */
export function announcedOnion(details: OnHeadersReceivedListenerDetails): string | null {
  if (details.resourceType !== 'mainFrame') return null;
  return onionLocationOf(headerOf(details.responseHeaders, 'onion-location'), details.url);
}

/**
 * Na sessão de uma janela Tor, avisa quando a página principal anuncia a versão `.onion`. Só
 * lê o cabeçalho; a resposta segue igual.
 */
export function watchOnionLocation(
  session: Session,
  report: (contentsId: number, onionUrl: string) => void,
): void {
  requestGateOf(session).setHeadersObserver((details) => {
    const onion = announcedOnion(details);
    if (onion !== null && details.webContentsId !== undefined) {
      report(details.webContentsId, onion);
    }
  });
}
