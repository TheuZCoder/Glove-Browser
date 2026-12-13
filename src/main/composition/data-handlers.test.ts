import { describe, expect, it, vi } from 'vitest';
import type { HistorySearchResult } from '../../contracts/history';
import type { SqliteHistoryRepository } from '../infrastructure/storage/sqlite-history-repository';
import { dataHandlers, type DataHandlerDependencies } from './data-handlers';

function setup(result: HistorySearchResult) {
  const search = vi.fn(() => result);
  const history = { search } as unknown as SqliteHistoryRepository;
  const dependencies = {
    history: () => history,
    bookmarks: () => null,
    insights: [],
    runtimes: () => [],
    browsingData: { clearSiteData: vi.fn(), clearCache: vi.fn() },
    permissions: { forgetSite: vi.fn() },
    presenting: () => false,
    searchShortcuts: () => [],
  } satisfies DataHandlerDependencies;
  return { handlers: dataHandlers(dependencies), search };
}

const SENDER = { id: 1 };

describe('busca no histórico pela IPC', () => {
  it('FEAT-156 CA-03: cada página web traz o seu site; fora de http(s), nenhum', async () => {
    const { handlers, search } = setup({
      entries: [
        { id: 1, url: 'https://docs.exemplo.com.br/a', title: 'A', visitedAt: 2 },
        { id: 2, url: 'about:blank', title: '', visitedAt: 1 },
      ],
      hasMore: false,
    });

    const result = await handlers['history:search'](
      { query: '', before: null, site: 'exemplo.com.br' },
      SENDER,
    );

    expect(search).toHaveBeenCalledWith({ query: '', before: null, site: 'exemplo.com.br' });
    expect(result.entries).toEqual([
      {
        id: 1,
        url: 'https://docs.exemplo.com.br/a',
        title: 'A',
        visitedAt: 2,
        site: 'exemplo.com.br',
      },
      { id: 2, url: 'about:blank', title: '', visitedAt: 1 },
    ]);
  });
});
