import { siteOf } from '../blocker/site';

/**
 * JavaScript desligado por site (FEAT-093, RF-PRV-25). Regras puras: de que página é o pedido e
 * se ela está na lista.
 */

/** Um pedido ou resposta, como o Electron conta. */
export type ScriptsOffRequest = { url: string; resourceType: string };

/**
 * O site da página a que o pedido pertence. O documento principal é a própria página (a aba
 * ainda mostra a anterior); o resto é da página que a aba mostra agora.
 */
export function pageSiteOf(
  request: ScriptsOffRequest,
  currentPageUrl: () => string,
): string | null {
  return siteOf(request.resourceType === 'mainFrame' ? request.url : currentPageUrl());
}

/** A lista nova depois de ligar ou desligar o JavaScript no site. */
export function toggledScriptsOff(sites: readonly string[], site: string): string[] {
  return sites.includes(site) ? sites.filter((entry) => entry !== site) : [...sites, site];
}
