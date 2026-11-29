import { join } from 'node:path';
import type { Logger } from '../application/ports';
import { SqliteBookmarkRepository } from '../infrastructure/storage/sqlite-bookmark-repository';
import { SqliteHistoryRepository } from '../infrastructure/storage/sqlite-history-repository';

/** Abre o histórico (FEAT-019, ADR-0012) e os favoritos (FEAT-020) da pasta do usuário. */
export function openStorage(userDataPath: string, logger: Logger) {
  return {
    history: new SqliteHistoryRepository({
      path: join(userDataPath, 'history.sqlite'),
      logger,
      now: Date.now,
    }),
    bookmarks: new SqliteBookmarkRepository({
      path: join(userDataPath, 'bookmarks.sqlite'),
      logger,
      now: Date.now,
    }),
  };
}
