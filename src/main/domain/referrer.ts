import { siteOf } from './blocker/site';

/**
 * Referer entre sites só com a origem (RF-PRV-13, FEAT-043). O Chromium já faz isso por padrão
 * (`strict-origin-when-cross-origin`), mas a página pode pedir mais com `referrerpolicy` ou
 * `<meta name="referrer">`. Aqui o caminho e a busca nunca saem para outro site, peça a página o
 * que pedir. No mesmo site, nada muda.
 *
 * Devolve o Referer novo, ou `null` quando ele pode seguir como está.
 */
export function crossSiteReferrer(referrer: string, requestUrl: string): string | null {
  const from = siteOf(referrer);
  if (from === null) return null;
  // WebSocket conta como o site do mesmo host.
  if (from === siteOf(requestUrl.replace(/^ws(s?):/i, 'http$1:'))) return null;
  const trimmed = `${new URL(referrer).origin}/`;
  return trimmed === referrer ? null : trimmed;
}

/** O nome do cabeçalho Referer como veio, sem diferenciar maiúsculas. */
export function referrerHeaderName(headers: Readonly<Record<string, string>>): string | null {
  return Object.keys(headers).find((name) => name.toLowerCase() === 'referer') ?? null;
}

/** Os cabeçalhos com o Referer reduzido, ou os mesmos, sem cópia, quando nada muda. */
export function withCrossSiteReferrer(
  headers: Record<string, string>,
  requestUrl: string,
): Record<string, string> {
  const name = referrerHeaderName(headers);
  const referrer = name === null ? undefined : headers[name];
  if (name === null || referrer === undefined) return headers;
  const trimmed = crossSiteReferrer(referrer, requestUrl);
  return trimmed === null ? headers : { ...headers, [name]: trimmed };
}
