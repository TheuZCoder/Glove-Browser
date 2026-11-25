import {
  clearBrowsingData,
  type BrowsingDataCleaner,
  type ClearBrowsingDataDependencies,
} from '../application/clear-browsing-data';
import { suggestAddresses } from '../application/address-suggestions';
import type { SqliteBookmarkRepository } from '../infrastructure/storage/sqlite-bookmark-repository';
import type { SqliteHistoryRepository } from '../infrastructure/storage/sqlite-history-repository';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type DataHandlerDependencies = {
  /** Abertos em `start`; `null` antes disso e depois de fechar o app. */
  history: () => SqliteHistoryRepository | null;
  bookmarks: () => SqliteBookmarkRepository | null;
  /** As janelas abertas agora. */
  runtimes: () => Iterable<BrowserRuntime>;
  /** Cookies, dados e cache das janelas normais (FEAT-023). */
  browsingData: BrowsingDataCleaner;
  permissions: ClearBrowsingDataDependencies['permissions'];
};

/** Histórico (FEAT-019), sugestões da barra (FEAT-021) e "Limpar dados de navegação" (FEAT-023). */
export function dataHandlers({
  history,
  bookmarks,
  runtimes,
  browsingData,
  permissions,
}: DataHandlerDependencies): Pick<
  IpcHandlers,
  'history:search' | 'history:remove' | 'history:clear' | 'data:clear' | 'suggestions:query'
> {
  return {
    'history:search': (input) => history()?.search(input) ?? { entries: [], hasMore: false },
    'history:remove': (id) => {
      history()?.remove(id);
    },
    'history:clear': () => {
      history()?.clear();
    },
    'data:clear': (input) =>
      clearBrowsingData(input, {
        now: Date.now,
        history: history(),
        forgetClosedTabs: (site) => {
          for (const { tabs, scope } of runtimes()) {
            if (scope === 'normal') tabs.forgetClosedTabs(site);
          }
        },
        browsingData,
        permissions,
      }),
    'suggestions:query': (text) =>
      suggestAddresses(text, { history: history(), bookmarks: bookmarks() }),
  };
}
