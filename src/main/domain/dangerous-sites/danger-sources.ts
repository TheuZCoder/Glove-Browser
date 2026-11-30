/**
 * De onde vêm as listas de sites perigosos (FEAT-119, ADR-0021). Sem dependências: também é lido
 * pelo build (avisos de licença) e pelo `filters:build`.
 */

/** Onde as listas são publicadas (ADR-0005). */
export const DANGER_LISTS_HOST = 'malware-filter.gitlab.io';

/**
 * Sites de malware (URLhaus, abuse.ch, só os endereços no ar) e de golpe (OpenPhish, PhishTank e
 * outros), as duas no formato do uBlock, CC0/MIT. Atualizadas a cada 12 h na fonte.
 */
export const DANGER_LISTS: readonly string[] = [
  `https://${DANGER_LISTS_HOST}/malware-filter/urlhaus-filter-online.txt`,
  `https://${DANGER_LISTS_HOST}/malware-filter/phishing-filter.txt`,
];

/** Nome do arquivo do índice no perfil e entre as listas embutidas. */
export const DANGER_INDEX_FILE = 'dangerous-sites.bin';
