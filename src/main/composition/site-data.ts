import { join } from 'node:path';
import { session } from 'electron';
import type { ForgottenSitesReport } from '../../contracts/forgotten-sites';
import { cleanForgottenSites } from '../application/forgotten-site-cleanup';
import type { PermissionService } from '../application/permission-service';
import type { Logger } from '../application/ports';
import { siteOf } from '../domain/blocker/site';
import { dayOf, monthOf } from '../domain/forgotten-sites/forgotten-sites';
import type { Preferences } from '../domain/preferences';
import { electronBrowsingData } from '../infrastructure/electron/browsing-data';
import type { SqliteBookmarkRepository } from '../infrastructure/storage/sqlite-bookmark-repository';
import type { SqliteHistoryRepository } from '../infrastructure/storage/sqlite-history-repository';
import { SqliteSiteVisitsRepository } from '../infrastructure/storage/sqlite-site-visits-repository';
import type { IpcHandlers } from '../ipc/router';
import { BROWSING_PARTITION } from './browsing-sessions';
import { knownOriginsOf } from './data-handlers';
import type { BrowserRuntime } from './runtime';
import { testDaysAhead, testForgottenSitesDelayMs } from './test-switches';

/** A primeira faxina espera o Glove abrir e as abas carregarem. */
export const FIRST_CLEANUP_DELAY_MS = 2 * 60 * 1000;
export const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type SiteDataSources = {
  history: () => SqliteHistoryRepository | null;
  bookmarks: () => Pick<SqliteBookmarkRepository, 'list'> | null;
  runtimes: () => Iterable<BrowserRuntime>;
  preferences: () => Preferences;
  /** Decisões de permissão das janelas normais (FEAT-115). */
  permissions: () => Pick<PermissionService, 'savedDecisions' | 'forgetSite'>;
  logger: Logger;
};

/** O relógio da faxina; o E2E o adianta em dias. */
const now = () => Date.now() + testDaysAhead() * CLEANUP_INTERVAL_MS;

/** Sites que a faxina nunca apaga: mantidos ao sair, cofre, favoritos e abas normais abertas. */
function keptSites({ preferences, bookmarks, runtimes }: SiteDataSources): Set<string> {
  const { clearOnExit, vaultSites } = preferences();
  const urls = (bookmarks()?.list() ?? []).flatMap(({ url }) => (url === null ? [] : [url]));
  for (const { tabs, scope } of runtimes()) {
    if (scope === 'normal') urls.push(...tabs.snapshot().map(({ url }) => url));
  }
  const sites = urls.map((url) => siteOf(url)).filter((site) => site !== null);
  return new Set([...clearOnExit.keepSites, ...vaultSites, ...sites]);
}

/**
 * Os dados que os sites deixam nas janelas normais: a limpeza pedida pelo usuário (FEAT-023,
 * FEAT-046) e a faxina dos sites esquecidos (FEAT-108, com as permissões desde a FEAT-115), uma
 * vez por dia.
 */
export function createSiteData(sources: SiteDataSources) {
  const browsingData = electronBrowsingData({
    // A sessão só existe depois que o app fica pronto.
    session: () => session.fromPartition(BROWSING_PARTITION),
    knownOrigins: (site) => knownOriginsOf(site, sources.history(), sources.runtimes()),
  });
  let visits: SqliteSiteVisitsRepository | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function cleanup(): Promise<void> {
    if (!visits?.isOpen) return;
    await cleanForgottenSites({
      visits,
      cleaner: browsingData,
      permissions: {
        sites: () => Object.keys(sources.permissions().savedDecisions),
        forgetSite: (site) => sources.permissions().forgetSite(site),
      },
      cookieSites: () => browsingData.cookieSites(),
      keep: () => keptSites(sources),
      afterDays: () => sources.preferences().forgetSitesAfter,
      now,
      logger: sources.logger,
    }).catch((error: unknown) => {
      sources.logger.error('Glove: falha na faxina dos sites esquecidos.', error);
    });
  }

  function schedule(delay: number): void {
    timer = setTimeout(() => {
      void cleanup().finally(() => {
        if (timer !== null) schedule(CLEANUP_INTERVAL_MS);
      });
    }, delay);
    timer.unref();
  }

  return {
    browsingData,
    /** A página que uma janela normal abriu; o site em modo cofre não deixa rastro (FEAT-060). */
    recordVisit: (url: string, visitedAt: number): void => {
      const site = siteOf(url);
      if (site !== null && !sources.preferences().vaultSites.includes(site)) {
        visits?.record(site, dayOf(visitedAt));
      }
    },
    /** "Limpar dados de navegação" tira as visitas junto com o histórico. */
    clearable: {
      removeMatching: (filter: { since: number | null; site: string | null }) => {
        visits?.removeMatching(filter);
      },
    },
    start(userDataPath: string): void {
      visits = new SqliteSiteVisitsRepository({
        path: join(userDataPath, 'site-visits.sqlite'),
        logger: sources.logger,
      });
      schedule(testForgottenSitesDelayMs() ?? FIRST_CLEANUP_DELAY_MS);
    },
    close(): void {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      visits?.close();
      visits = null;
    },
    handlers: (): Pick<IpcHandlers, 'settings:forgotten-sites'> => ({
      'settings:forgotten-sites': (): ForgottenSitesReport => ({
        cleanedThisMonth: visits?.cleanedIn(monthOf(now())) ?? 0,
      }),
    }),
  };
}
