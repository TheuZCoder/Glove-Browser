/** Maior endereço `.onion` aceito do cabeçalho; um v3 com caminho cabe com folga. */
const MAX_ONION_URL_LENGTH = 2048;

/**
 * FEAT-116: o endereço `.onion` que o site anuncia no cabeçalho `Onion-Location`, nas regras do
 * Tor Browser: só vale numa página HTTPS que não é `.onion`, e o destino tem de ser um endereço
 * http(s) num nome `.onion`. Qualquer outra coisa é ignorada (`null`).
 */
export function onionLocationOf(header: string | undefined, pageUrl: string): string | null {
  if (header === undefined || header.length > MAX_ONION_URL_LENGTH) return null;
  const page = parseUrl(pageUrl);
  if (page?.protocol !== 'https:' || isOnion(page.hostname)) return null;
  const target = parseUrl(header.trim());
  if (target === null || !isOnion(target.hostname)) return null;
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return null;
  return target.toString();
}

function isOnion(hostname: string): boolean {
  return hostname.endsWith('.onion');
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}
