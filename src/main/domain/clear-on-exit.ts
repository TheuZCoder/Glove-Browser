import {
  CLEAR_ON_EXIT_OFF,
  MAX_KEEP_SITES,
  type ClearOnExitSettings,
} from '../../contracts/clear-on-exit';
import { isRecord } from '../../contracts/guards';
import { isSite } from './blocker/site';
import { clearSiteOf } from './clear-data/clear-data';

/**
 * Os sites que o usuário digitou para manter, como sites (`mail.exemplo.com` vira
 * `exemplo.com`), sem repetição e em ordem alfabética. `null` se algum não é site.
 */
export function keepSitesOf(inputs: readonly string[]): string[] | null {
  const sites = new Set<string>();
  for (const input of inputs) {
    const site = clearSiteOf(input);
    if (site === undefined) return null;
    if (site !== null) sites.add(site);
  }
  if (sites.size > MAX_KEEP_SITES) return null;
  return [...sites].sort();
}

/** Lê o que veio do disco: o que não serve vira "desligado", e sites inválidos saem. */
export function normalizeClearOnExit(raw: unknown): ClearOnExitSettings {
  if (!isRecord(raw) || typeof raw.enabled !== 'boolean' || !Array.isArray(raw.keepSites)) {
    return CLEAR_ON_EXIT_OFF;
  }
  const keepSites = raw.keepSites
    .filter((site): site is string => typeof site === 'string' && isSite(site))
    .slice(0, MAX_KEEP_SITES);
  return { enabled: raw.enabled, keepSites: [...new Set(keepSites)].sort() };
}
