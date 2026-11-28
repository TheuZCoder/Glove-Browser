import { withoutTrackingParams } from './tracking-params';

/**
 * Páginas que só registram o clique e mandam ao destino que vem num parâmetro (FEAT-092). Ao
 * navegar para uma delas, o Glove vai direto ao destino: um pedido a menos, e o site não fica
 * sabendo o que foi clicado.
 */
type TrackingRedirect = {
  /** O host, ou `google` para qualquer `google.<país>` (`www.` incluído). */
  host: string;
  path: RegExp;
  params: readonly string[];
};

const REDIRECTS: readonly TrackingRedirect[] = [
  { host: 'google', path: /^\/url$/, params: ['q', 'url'] },
  { host: 'l.facebook.com', path: /^\/l\.php$/, params: ['u'] },
  { host: 'lm.facebook.com', path: /^\/l\.php$/, params: ['u'] },
  { host: 'l.messenger.com', path: /^\/l\.php$/, params: ['u'] },
  { host: 'l.instagram.com', path: /^\/$/, params: ['u'] },
  { host: 'out.reddit.com', path: /^\/[^/]+$/, params: ['url'] },
  { host: 'www.youtube.com', path: /^\/redirect$/, params: ['q'] },
  { host: 'steamcommunity.com', path: /^\/linkfilter\/?$/, params: ['url', 'u'] },
];

/** Saltos seguidos que o Glove pula (um Google que aponta para um Facebook…). */
const MAX_HOPS = 3;

const GOOGLE_HOST = /^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/;

function matchesHost(rule: TrackingRedirect, host: string): boolean {
  return rule.host === 'google' ? GOOGLE_HOST.test(host) : rule.host === host;
}

function isWebAddress(value: string): boolean {
  return /^https?:\/\//i.test(value) && URL.canParse(value);
}

function destinationOf(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  const rule = REDIRECTS.find(
    (candidate) => matchesHost(candidate, host) && candidate.path.test(parsed.pathname),
  );
  if (!rule) return null;
  for (const name of rule.params) {
    const target = parsed.searchParams.get(name);
    // Só destino da web: um `javascript:` ou `file:` no parâmetro fica onde está.
    if (target !== null && isWebAddress(target)) return target;
  }
  return null;
}

/**
 * O destino de uma página de redirecionamento de rastreio, ou `null` se `url` não é uma. Pula
 * até `MAX_HOPS` saltos seguidos.
 */
export function skipTrackingRedirect(url: string): string | null {
  let current = url;
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const next = destinationOf(current);
    if (next === null) break;
    current = next;
  }
  return current === url ? null : current;
}

/**
 * O endereço sem rastreio (RF-PRV-09, FEAT-092): sem o salto de redirecionamento e sem
 * `utm_*`, `fbclid` e afins. `null` se não mudou nada.
 */
export function withoutTracking(url: string): string | null {
  const direct = skipTrackingRedirect(url) ?? url;
  const clean = withoutTrackingParams(direct) ?? direct;
  return clean === url ? null : clean;
}
