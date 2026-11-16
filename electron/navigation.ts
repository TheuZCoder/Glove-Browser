/** Somente HTTP e HTTPS sao protocolos navegaveis no MVP. */
export function isSafeWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/** Converte dominios em URLs; texto livre vira busca, sem aceitar javascript:, file: etc. */
export function resolveNavigation(input: string): string {
  const text = input.trim();
  if (!text) throw new Error('Digite um endereco ou termo para pesquisar.');
  if (text.length > 4096) throw new Error('Endereco muito longo.');

  if (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^localhost:\d+(?:\/|$)/i.test(text)) {
    if (!isSafeWebUrl(text)) throw new Error('Apenas enderecos HTTP ou HTTPS sao aceitos.');
    return new URL(text).toString();
  }

  const looksLikeHostname = !/\s/.test(text) && (
    /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/.*)?$/i.test(text) ||
    /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i.test(text) ||
    /^(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:\/.*)?$/.test(text)
  );

  if (looksLikeHostname) {
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(text);
    const url = new URL(`${isLocal ? 'http' : 'https'}://${text}`);
    if (isSafeWebUrl(url.toString())) return url.toString();
  }

  return `https://duckduckgo.com/?q=${encodeURIComponent(text)}`;
}
