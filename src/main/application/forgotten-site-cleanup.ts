import type { ForgetSitesAfter } from '../../contracts/forgotten-sites';
import { dayOf, forgottenSites, monthOf } from '../domain/forgotten-sites/forgotten-sites';
import type { BrowsingDataCleaner } from './clear-browsing-data';
import type { Logger } from './ports';

/** Onde fica o dia da última visita a cada site (FEAT-108). */
export type SiteVisits = {
  record(site: string, day: number): void;
  recordFirstSeen(sites: readonly string[], day: number): void;
  lastVisits(): ReadonlyMap<string, number>;
  /** Tira os sites e soma a faxina deles no mês. */
  forget(sites: readonly string[], month: string): void;
  cleanedIn(month: string): number;
};

export type ForgottenSiteCleanupOptions = {
  visits: SiteVisits;
  cleaner: Pick<BrowsingDataCleaner, 'clearSiteData' | 'clearCache'>;
  /**
   * Decisões de permissão lembradas (FEAT-115): o site esquecido perde também as permissões, e
   * o site que só tem permissão (sem cookie nem visita) começa a contar hoje.
   */
  permissions: { sites(): readonly string[]; forgetSite(site: string): Promise<void> };
  /** Sites com cookies na sessão normal: os que ainda não têm dia começam a contar hoje. */
  cookieSites: () => Promise<readonly string[]>;
  /** Mantidos ao sair (FEAT-046), favoritos e abas abertas: nunca saem. */
  keep: () => ReadonlySet<string>;
  afterDays: () => ForgetSitesAfter;
  now: () => number;
  logger: Logger;
};

/**
 * Uma faxina (FEAT-108): apaga cookies, dados, cache e permissões lembradas (FEAT-115) de cada
 * site sem visita há mais do prazo, um site por vez para não pesar. Devolve quantos saíram. Um site que falha fica para a próxima.
 */
export async function cleanForgottenSites(options: ForgottenSiteCleanupOptions): Promise<number> {
  const afterDays = options.afterDays();
  if (afterDays === null) return 0;
  const { visits, cleaner, permissions, logger } = options;
  const now = options.now();
  const today = dayOf(now);
  visits.recordFirstSeen([...(await options.cookieSites()), ...permissions.sites()], today);
  const sites = forgottenSites({
    lastVisits: visits.lastVisits(),
    today,
    afterDays,
    keep: options.keep(),
  });
  const cleaned: string[] = [];
  for (const site of sites) {
    try {
      await cleaner.clearSiteData(site);
      await cleaner.clearCache(site);
      await permissions.forgetSite(site);
      cleaned.push(site);
    } catch (error) {
      logger.warn('Glove: a faxina não conseguiu apagar um site; fica para amanhã.', error);
    }
  }
  visits.forget(cleaned, monthOf(now));
  return cleaned.length;
}
