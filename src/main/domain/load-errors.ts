import type { LoadErrorKind } from '../../contracts/browser-state';

/**
 * Agrupa os erros de rede do Chromium (`ERR_NAME_NOT_RESOLVED`, `net::ERR_CERT_DATE_INVALID`...)
 * no que a página de erro do Glove explica ao usuário (RF-NAV-09). Um código desconhecido cai
 * em `unknown`, que mostra a explicação genérica.
 */
export function classifyLoadError(description: string): LoadErrorKind {
  const code = netErrorCode(description) ?? '';
  if (EXACT.has(code)) return EXACT.get(code) ?? 'unknown';
  if (code.startsWith('ERR_CERT_') || code.startsWith('ERR_SSL_')) return 'tls';
  if (code.startsWith('ERR_DNS_') || code.startsWith('ERR_NAME_')) return 'dns';
  // Com proxy, a falha é dele, e a página diz isso (FEAT-033).
  if (code.startsWith('ERR_PROXY_') || code === 'ERR_SOCKS_CONNECTION_FAILED') return 'proxy';
  return 'unknown';
}

const EXACT = new Map<string, LoadErrorKind>([
  ['ERR_NAME_NOT_RESOLVED', 'dns'],
  ['ERR_NAME_RESOLUTION_FAILED', 'dns'],
  ['ERR_ICANN_NAME_COLLISION', 'dns'],
  ['ERR_INTERNET_DISCONNECTED', 'offline'],
  ['ERR_NETWORK_CHANGED', 'offline'],
  ['ERR_NETWORK_ACCESS_DENIED', 'offline'],
  ['ERR_TIMED_OUT', 'timeout'],
  ['ERR_CONNECTION_TIMED_OUT', 'timeout'],
  ['ERR_CONNECTION_REFUSED', 'connection'],
  ['ERR_CONNECTION_RESET', 'connection'],
  ['ERR_CONNECTION_CLOSED', 'connection'],
  ['ERR_CONNECTION_ABORTED', 'connection'],
  ['ERR_CONNECTION_FAILED', 'connection'],
  ['ERR_ADDRESS_UNREACHABLE', 'connection'],
  ['ERR_ADDRESS_INVALID', 'connection'],
  ['ERR_EMPTY_RESPONSE', 'connection'],
  ['ERR_TUNNEL_CONNECTION_FAILED', 'connection'],
  ['ERR_BAD_SSL_CLIENT_AUTH_CERT', 'tls'],
  ['ERR_SSL_PROTOCOL_ERROR', 'tls'],
  ['ERR_BLOCKED_BY_CLIENT', 'blocked'],
]);

/**
 * O código do Chromium dentro da mensagem. `loadURL` rejeita com
 * "ERR_NAME_NOT_RESOLVED (-105) loading '...'"; o evento `did-fail-load` traz só o código.
 */
export function netErrorCode(description: string): string | null {
  return /\bERR_[A-Z0-9_]+/i.exec(description)?.[0].toUpperCase() ?? null;
}
