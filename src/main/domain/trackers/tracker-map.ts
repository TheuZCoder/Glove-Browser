import type { ReceiptEntry } from '../../../contracts/trackers';
import { siteOf } from '../blocker/site';

/**
 * "Quem te segue" (FEAT-056, RF-PRV-18). Regras puras: o que um bloqueio diz sobre quem segue o
 * usuário entre sites, e o recibo de cada página.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** O relatório olha a última semana. */
export const TRACKER_REPORT_WINDOW_MS = 7 * DAY_MS;

/** O que passou disso sai do arquivo ao abrir, como o histórico faz. */
export const TRACKER_RETENTION_MS = 30 * DAY_MS;

/** Domínios no relatório e sites de exemplo de cada um. */
export const TRACKER_REPORT_LIMIT = 50;
export const TRACKER_RECENT_SITES = 6;

/** Domínios guardados no recibo de uma página. */
export const RECEIPT_LIMIT = 8;

export type Sighting = { tracker: string; site: string };

/**
 * Um bloqueio vira "visto em" quando o pedido barrado ia para outro site que não o da página.
 * Sem página (service worker) ou no próprio site, não diz nada sobre seguir entre sites.
 */
export function sightingOf(requestUrl: string, pageUrl: string | null): Sighting | null {
  const tracker = siteOf(requestUrl);
  const site = pageUrl === null ? null : siteOf(pageUrl);
  if (tracker === null || site === null || tracker === site) return null;
  return { tracker, site };
}

/** Soma um bloqueio ao recibo; os que mais tentaram ficam em cima. */
export function addToReceipt(
  receipt: readonly ReceiptEntry[],
  site: string,
): readonly ReceiptEntry[] {
  const known = receipt.find((entry) => entry.site === site);
  const next = known
    ? receipt.map((entry) => (entry === known ? { site, count: entry.count + 1 } : entry))
    : [...receipt, { site, count: 1 }];
  // Ordenação estável: no empate, quem chegou primeiro fica na frente.
  return [...next].sort((a, b) => b.count - a.count).slice(0, RECEIPT_LIMIT);
}
