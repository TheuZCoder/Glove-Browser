import type { SearchShortcut } from '../../contracts/search-shortcuts';
import {
  clearBrowsingData,
  type BrowsingDataCleaner,
  type ClearBrowsingDataDependencies,
} from '../application/clear-browsing-data';
import { suggestAddresses, type OpenTab } from '../application/address-suggestions';
import { withLookalikeWarning } from '../application/lookalike-warning';
import {
  TOP_SITES_LIMIT,
  TOP_SITES_WINDOW_MS,
  type HistoryEntry,
  type HistorySearchInput,
  type HistorySearchResult,
} from '../../contracts/history';
import { siteOf } from '../domain/blocker/site';
import { MAX_CLEAR_ORIGINS } from '../infrastructure/electron/browsing-data';
import type { SqliteBookmarkRepository } from '../infrastructure/storage/sqlite-bookmark-repository';
import type { SqliteHistoryRepository } from '../infrastructure/storage/sqlite-history-repository';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type DataHandlerDependencies = {
  /** Abertos em `start`; `null` antes disso e depois de fechar o app. */
  history: () => SqliteHistoryRepository | null;
  bookmarks: () => SqliteBookmarkRepository | null;
  /** "Quem te segue" (FEAT-056) e o diário de permissões (FEAT-062) saem com o histórico. */
  insights: ClearBrowsingDataDependencies['insights'];
  /** As janelas abertas agora. */
  runtimes: () => Iterable<BrowserRuntime>;
  /** Cookies, dados e cache das janelas normais (FEAT-023). */
  browsingData: BrowsingDataCleaner;
  permissions: ClearBrowsingDataDependencies['permissions'];
  /** Com a tela compartilhada, a barra não sugere nada do histórico nem dos favoritos (FEAT-061). */
  presenting: () => boolean;
  /** Atalhos de busca do usuário (FEAT-117). */
  searchShortcuts: () => readonly SearchShortcut[];
  /** As janelas normais fechadas que Ctrl+Shift+T ainda reabre (FEAT-148). */
  forgetClosedWindows?: (site: string | null) => void;
};

/** Histórico (FEAT-019), sugestões da barra (FEAT-021) e "Limpar dados de navegação" (FEAT-023). */
export function dataHandlers({
  history,
  bookmarks,
  insights,
  runtimes,
  browsingData,
  permissions,
  presenting,
  searchShortcuts,
  forgetClosedWindows,
}: DataHandlerDependencies): Pick<
  IpcHandlers,
  | 'history:search'
  | 'history:remove'
  | 'history:clear'
  | 'history:top-sites'
  | 'history:hide-top-site'
  | 'data:clear'
  | 'suggestions:query'
> {
  return {
    'history:search': (input) => searchHistory(presenting() ? null : history(), input),
    'history:remove': (id) => {
      history()?.remove(id);
    },
    'history:clear': () => {
      history()?.clear();
    },
    // Só para a janela normal, e nada com a tela compartilhada (FEAT-096, FEAT-061).
    'history:top-sites': (_input, sender) =>
      presenting() || !isNormalWindow(sender.id, runtimes())
        ? []
        : (history()?.topSites(Date.now() - TOP_SITES_WINDOW_MS, TOP_SITES_LIMIT) ?? []),
    'history:hide-top-site': (site) => {
      history()?.hideTopSite(site);
    },
    'data:clear': (input) =>
      clearBrowsingData(input, {
        now: Date.now,
        history: history(),
        insights,
        forgetClosedTabs: (site) => {
          for (const { tabs, scope } of runtimes()) {
            if (scope === 'normal') tabs.forgetClosedTabs(site);
          }
          forgetClosedWindows?.(site);
        },
        browsingData,
        permissions,
      }),
    'suggestions:query': (text, sender) =>
      presenting()
        ? []
        : suggestAddresses(text, {
            history: history(),
            bookmarks: bookmarks(),
            openTabs: otherTabsOf(sender.id, runtimes()),
            searchShortcuts: searchShortcuts(),
          }),
  };
}

/** Quem pergunta é a UI de uma janela normal (nem privada, nem Tor). */
function isNormalWindow(senderId: number, runtimes: Iterable<BrowserRuntime>): boolean {
  for (const { window, scope } of runtimes) {
    if (!window.isDestroyed() && window.webContents.id === senderId) return scope === 'normal';
  }
  return false;
}

/** As abas com página da janela que pergunta, menos a ativa (FEAT-088). */
function otherTabsOf(senderId: number, runtimes: Iterable<BrowserRuntime>): OpenTab[] {
  for (const { window, tabs } of runtimes) {
    if (window.isDestroyed() || window.webContents.id !== senderId) continue;
    return tabs
      .snapshot()
      .filter((tab) => !tab.isNewTab && tab.url !== '' && tab.id !== tabs.activeId)
      .map(({ id, url, title }) => ({ id, url, title }));
  }
  return [];
}

/**
 * As origens de um site que o usuário visitou nas janelas normais: pelo histórico e pelas abas
 * abertas. "Limpar dados" de um site apaga o que cada uma delas guardou (FEAT-023).
 */
export function knownOriginsOf(
  site: string,
  history: Pick<SqliteHistoryRepository, 'originsOf'> | null,
  runtimes: Iterable<BrowserRuntime>,
): string[] {
  const origins = new Set(history?.originsOf(site, MAX_CLEAR_ORIGINS) ?? []);
  for (const { tabs, scope } of runtimes) {
    if (scope !== 'normal') continue;
    for (const { url } of tabs.snapshot()) {
      if (siteOf(url) === site) origins.add(new URL(url).origin);
    }
  }
  return [...origins];
}

/**
 * Uma página do histórico, com o aviso de disfarce nos domínios que imitam outro (FEAT-100) e o
 * site de cada página web, para "Mais deste site" (FEAT-156).
 */
function searchHistory(
  history: Pick<SqliteHistoryRepository, 'search'> | null,
  input: HistorySearchInput,
): HistorySearchResult {
  if (!history) return { entries: [], hasMore: false };
  const { entries, hasMore } = history.search(input);
  return { entries: entries.map((entry) => withSite(withLookalikeWarning(entry))), hasMore };
}

function withSite(entry: HistoryEntry): HistoryEntry {
  const site = siteOf(entry.url);
  return site === null ? entry : { ...entry, site };
}
