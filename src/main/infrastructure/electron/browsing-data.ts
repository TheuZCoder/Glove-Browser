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
}: BrowsingDataOptions): BrowsingDataCleaner {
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

  return {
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
