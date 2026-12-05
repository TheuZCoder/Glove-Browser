import { siteOf } from './site';

/**
 * Tipos de pedido que só servem para avisar alguém do que a página fez (FEAT-104): `ping` (o
 * `navigator.sendBeacon` e o `<a ping>`) e `cspReport` (relatórios de CSP e da Reporting API,
 * que levam o endereço da página).
 */
const REPORT_TYPES: ReadonlySet<string> = new Set(['ping', 'cspReport']);

/**
 * O pedido é um aviso para outro site que não o da página (FEAT-104). Os avisos para o próprio
 * site passam, para não quebrar nada; sem página conhecida, também passam (na dúvida, o motor
 * de bloqueio continua decidindo).
 */
export function isCrossSiteReport(
  resourceType: string,
  requestUrl: string,
  pageUrl: string | null,
): boolean {
  if (!REPORT_TYPES.has(resourceType) || pageUrl === null) return false;
  const pageSite = siteOf(pageUrl);
  const targetSite = siteOf(requestUrl);
  return pageSite !== null && targetSite !== null && pageSite !== targetSite;
}
