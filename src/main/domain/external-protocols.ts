/**
 * Protocolos externos (FEAT-012, RNF-SEG-05): quais endereços fora da web o Glove aceita
 * entregar a outro aplicativo, sempre depois de o usuário confirmar.
 */

/**
 * Esquemas aceitos. É uma lista do que pode, e não do que não pode: no Windows, esquemas como
 * `ms-msdt:` e `search-ms:` já foram usados para atacar o sistema a partir de um link.
 */
export const EXTERNAL_SCHEMES: ReadonlySet<string> = new Set([
  'mailto',
  'tel',
  'sms',
  'callto',
  'magnet',
  'webcal',
  'geo',
  'xmpp',
  'sip',
  'sips',
  'irc',
  'ircs',
  'matrix',
  'bitcoin',
  'zoommtg',
  'zoomus',
  'msteams',
  'slack',
  'spotify',
  'steam',
  'tg',
  'whatsapp',
]);

/** Endereços maiores que isto não são entregues: nenhum uso legítimo precisa, e evita abuso. */
export const MAX_EXTERNAL_URL_LENGTH = 2048;

/** Esquema (sem `:`) de um endereço que pode ir para outro aplicativo, ou `null`. */
export function externalSchemeOf(url: string): string | null {
  if (url.length > MAX_EXTERNAL_URL_LENGTH) return null;
  const match = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  const scheme = match?.[1]?.toLowerCase();
  return scheme !== undefined && EXTERNAL_SCHEMES.has(scheme) ? scheme : null;
}
