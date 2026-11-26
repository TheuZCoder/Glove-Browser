import { siteOf } from '../blocker/site';

/**
 * Modo cofre por site (FEAT-060, RF-PRV-21). Regras puras: o que uma página em cofre pode pedir.
 */

/** Endereço de rede pelo site: `ws(s)` vale como `http(s)`. */
function requestSiteOf(url: string): string | null {
  return siteOf(url.replace(/^ws(s?):/i, 'http$1:'));
}

/**
 * O pedido sai de uma página em cofre para outro site: é cancelado. Navegar a página inteira
 * para fora (`mainFrame`) continua valendo: é o usuário saindo do cofre.
 */
export function vaultBlocks(pageSite: string, requestUrl: string, resourceType: string): boolean {
  if (resourceType === 'mainFrame') return false;
  const requestSite = requestSiteOf(requestUrl);
  return requestSite !== null && requestSite !== pageSite;
}

/** A lista nova depois de ligar ou desligar o cofre no site. */
export function toggledVault(sites: readonly string[], site: string): string[] {
  return sites.includes(site) ? sites.filter((entry) => entry !== site) : [...sites, site];
}
