import { parse } from 'tldts-experimental';

/** Maior nome de host válido (RFC 1035) ou endereço IPv6 por extenso. */
export const MAX_SITE_LENGTH = 253;
const SITE_PATTERN = /^[a-z0-9.:-]+$/;

/**
 * Site de um endereço web: o domínio registrável (eTLD+1), como `example.co.uk` para
 * `news.example.co.uk`. Sufixos privados contam (`a.github.io` é um site), porque cada um é de
 * um dono diferente. IP e `localhost` usam o próprio host. Fora de http(s), não há site.
 */
export function siteOf(url: string): string | null {
  if (!/^https?:\/\//i.test(url)) return null;
  const parsed = parse(url, { allowPrivateDomains: true });
  const site = parsed.isIp === true ? parsed.hostname : (parsed.domain ?? parsed.hostname);
  return site && isSite(site) ? site : null;
}

/** Valida uma entrada lida do disco: minúscula, sem esquema, caminho ou porta. */
export function isSite(value: string): boolean {
  return value.length > 0 && value.length <= MAX_SITE_LENGTH && SITE_PATTERN.test(value);
}
