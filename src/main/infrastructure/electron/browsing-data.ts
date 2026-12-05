import type { Cookie, Session } from 'electron';
import type { BrowsingDataCleaner } from '../../application/clear-browsing-data';
import { siteOf } from '../../domain/blocker/site';

/** Tudo o que o site guarda, menos cookies (apagados um a um) e cache (pedido à parte). */
const SITE_STORAGE = [
  'backgroundFetch',
  'fileSystems',
  'indexedDB',
  'localStorage',
  'serviceWorkers',
  'webSQL',
] as const;

/** Limite de origens por pedido: um site com milhares de subdomínios não trava a limpeza. */
export const MAX_CLEAR_ORIGINS = 1000;

/** Limpeza ao sair (FEAT-046): tudo da sessão normal, menos os sites mantidos. */
export type ExitDataCleaner = {
  clearAllExcept(keepSites: readonly string[]): Promise<void>;
};

/** Os sites que têm cookies na sessão normal, para a faxina (FEAT-108). */
export type CookieSites = { cookieSites(): Promise<string[]> };

export type BrowsingDataOptions = {
  session: () => Session;
  /** Origens conhecidas do site: abas abertas e histórico. */
  knownOrigins: (site: string) => string[];
};

const cookieHost = (cookie: Cookie) => (cookie.domain ?? '').replace(/^\./, '');

function cookieUrl(cookie: Cookie): string {
  return `${cookie.secure ? 'https' : 'http'}://${cookieHost(cookie)}${cookie.path ?? '/'}`;
}

/**
 * Limpeza da sessão normal pelo Electron (FEAT-023). Por site, os cookies são escolhidos pelo
 * domínio, com a mesma regra de site do bloqueador. O Electron só filtra o resto por origem
 * exata, então o Glove junta as origens que conhece: o próprio site, `www.`, os domínios dos
 * cookies, as abas abertas e o histórico.
 */
export function electronBrowsingData({
  session: sessionOf,
  knownOrigins,
}: BrowsingDataOptions): BrowsingDataCleaner & ExitDataCleaner & CookieSites {
  async function siteCookies(site: string): Promise<Cookie[]> {
    const cookies = await sessionOf().cookies.get({});
    return cookies.filter((cookie) => siteOf(`https://${cookieHost(cookie)}/`) === site);
  }

  function originsOf(site: string, cookies: readonly Cookie[]): string[] {
    // Um IP não tem `www.`, e o Electron recusa o pedido inteiro com uma origem inválida.
    const isIp = /^[\d.]+$/.test(site) || site.includes(':');
    const hosts = [site, ...(isIp ? [] : [`www.${site}`]), ...cookies.map(cookieHost)];
    const origins = new Set(knownOrigins(site));
    for (const host of hosts) {
      // IPv6 vai entre colchetes na origem.
      const name = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
      origins.add(`https://${name}`);
      origins.add(`http://${name}`);
    }
    return [...origins].slice(0, MAX_CLEAR_ORIGINS);
  }

  async function clearAllExcept(keepSites: readonly string[]): Promise<void> {
    const session = sessionOf();
    if (keepSites.length === 0) {
      await session.clearData({ dataTypes: ['cookies', ...SITE_STORAGE, 'cache'] });
      await session.cookies.flushStore();
      return;
    }
    const keep = new Set(keepSites);
    const cookies = await session.cookies.get({});
    const kept = new Map<string, Cookie[]>();
    const removals: Promise<void>[] = [];
    for (const cookie of cookies) {
      const site = siteOf(`https://${cookieHost(cookie)}/`);
      if (site !== null && keep.has(site)) kept.set(site, [...(kept.get(site) ?? []), cookie]);
      else removals.push(session.cookies.remove(cookieUrl(cookie), cookie.name));
    }
    await Promise.all(removals);
    // O Electron só poupa origens exatas: as conhecidas de cada site mantido.
    const excludeOrigins = [
      ...new Set(keepSites.flatMap((site) => originsOf(site, kept.get(site) ?? []))),
    ].slice(0, MAX_CLEAR_ORIGINS);
    await session.clearData({ dataTypes: [...SITE_STORAGE, 'cache'], excludeOrigins });
    await session.cookies.flushStore();
  }

  return {
    clearAllExcept,
    async cookieSites() {
      const cookies = await sessionOf().cookies.get({});
      const sites = cookies.map((cookie) => siteOf(`https://${cookieHost(cookie)}/`));
      return [...new Set(sites.filter((site) => site !== null))];
    },
    async clearSiteData(site) {
      const session = sessionOf();
      if (site === null) {
        await session.clearData({ dataTypes: ['cookies', ...SITE_STORAGE] });
        return;
      }
      const origins = originsOf(site, []);
      const cookies = await siteCookies(site);
      await Promise.all(
        cookies.map((cookie) => session.cookies.remove(cookieUrl(cookie), cookie.name)),
      );
      await session.clearData({
        dataTypes: [...SITE_STORAGE],
        origins: [...new Set([...origins, ...originsOf(site, cookies)])].slice(
          0,
          MAX_CLEAR_ORIGINS,
        ),
      });
    },
    async clearCache(site) {
      const session = sessionOf();
      if (site === null) {
        await session.clearCache();
        return;
      }
      await session.clearData({ dataTypes: ['cache'], origins: originsOf(site, []) });
    },
  };
}
