import { MAX_ADDRESS_LENGTH } from '../../contracts/limits';
import { FALLBACK_SEARCH_ENGINE, SEARCH_ENGINES } from '../../contracts/settings';
import { GloveFailure } from './glove-failure';

const DEFAULT_SEARCH_URL = SEARCH_ENGINES[FALLBACK_SEARCH_ENGINE].searchUrl;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/.*)?$/i;
const LOCAL_HOST_PREFIX = /^(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i;
/**
 * Rótulos com letras de qualquer alfabeto (`münchen.de`, `пример.рф`, `中国.cn`) e topo em letras
 * ou em Punycode (`.xn--p1ai`); o parser de URL converte para Punycode e recusa o que não for
 * domínio válido (FEAT-100, 4º incremento). Topo só de dígitos não é domínio: `3.14` é busca.
 */
const DOMAIN_NAME =
  /^(?:[\p{L}\p{M}\p{N}-]+\.)+(?:\p{L}[\p{L}\p{M}]+|xn--[a-z0-9-]+)(?::\d+)?(?:[/?#].*)?$/iu;
const IPV4_ADDRESS = /^(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:\/.*)?$/;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
/**
 * `localhost:3000` e `site.com:8080` parecem um esquema para o parser de URL, mas são domínio e
 * porta. Fora o `localhost`, o nome precisa de ponto: `tel:123` continua sendo esquema.
 */
const HOST_WITH_PORT = /^(?:localhost|[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+):\d+(?:[/?#]|$)/iu;
/** Metade de um par UTF-16 sem a outra metade: `encodeURIComponent` lança com ela. */
const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Somente HTTP e HTTPS são protocolos navegáveis. */
export function isSafeWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function looksLikeHostname(text: string): boolean {
  if (/\s/.test(text)) return false;
  return LOCAL_HOST.test(text) || DOMAIN_NAME.test(text) || IPV4_ADDRESS.test(text);
}

/**
 * Converte domínios em URLs; texto livre vira busca no buscador escolhido (`searchUrl`, que
 * termina no parâmetro da consulta). Não aceita `javascript:`, `file:` etc.
 */
export function resolveNavigation(input: string, searchUrl: string = DEFAULT_SEARCH_URL): string {
  const text = input.trim();
  if (!text) throw new GloveFailure('INVALID_ADDRESS', 'Endereço vazio.');
  if (text.length > MAX_ADDRESS_LENGTH) {
    throw new GloveFailure('INVALID_ADDRESS', 'Endereço muito longo.');
  }

  if (HAS_SCHEME.test(text) && !HOST_WITH_PORT.test(text)) {
    if (!isSafeWebUrl(text)) {
      throw new GloveFailure('INVALID_ADDRESS', 'Apenas endereços HTTP ou HTTPS são aceitos.');
    }
    return new URL(text).toString();
  }

  if (looksLikeHostname(text)) {
    const scheme = LOCAL_HOST_PREFIX.test(text) ? 'http' : 'https';
    // "999.999.999.999" parece IP, mas o parser recusa: vira busca (BUG-003).
    const url = `${scheme}://${text}`;
    if (isSafeWebUrl(url)) return new URL(url).toString();
  }

  return searchFor(text, searchUrl);
}

/**
 * O texto abre um site, e não uma busca, quando digitado na barra: `exemplo.com`,
 * `https://…`, `localhost:3000`. É a mesma regra de `resolveNavigation`, sem lançar erro; o menu
 * da barra a usa para escrever "Colar e ir" ou "Colar e pesquisar" (FEAT-144).
 */
export function looksLikeAddress(input: string): boolean {
  const text = input.trim();
  if (text === '' || text.length > MAX_ADDRESS_LENGTH) return false;
  if (HAS_SCHEME.test(text) && !HOST_WITH_PORT.test(text)) return isSafeWebUrl(text);
  return looksLikeHostname(text) && isSafeWebUrl(`http://${text}`);
}

/** O endereço da busca pelo texto, sempre busca, mesmo que o texto pareça um site (FEAT-085). */
export function searchFor(text: string, searchUrl: string = DEFAULT_SEARCH_URL): string {
  // Texto colado pode trazer um caractere partido ao meio; ele vira "�" na busca (BUG-003).
  return `${searchUrl}${encodeURIComponent(text.replace(LONE_SURROGATE, '\ufffd'))}`;
}
