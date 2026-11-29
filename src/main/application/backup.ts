import type { BackupImportResult } from '../../contracts/backup';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  parseBackupContents,
  type BackupContents,
} from '../domain/backup/backup-contents';
import { ruleLines } from '../domain/blocker/custom-filters';
import { exportBookmarksHtml, parseBookmarksHtml } from '../domain/bookmarks/netscape-html';
import { GloveFailure } from '../domain/glove-failure';
import { parsePreferences } from '../domain/preferences';
import type { CustomFiltersService } from './custom-filters-service';
import type { BookmarkRepository, StoredCustomFilters } from './ports';
import { savePreferences, type PreferencesStore } from './save-preferences';

/** Pasta onde entram os favoritos restaurados: nada do que já existe é apagado. */
export const RESTORED_FOLDER = 'Do backup';

export type BackupDependencies = {
  bookmarks: Pick<BookmarkRepository, 'list' | 'importTree'>;
  store: PreferencesStore;
  customFilters: Pick<CustomFiltersService, 'stored' | 'restore'>;
  now: () => Date;
};

/**
 * O que vai no backup (FEAT-111): favoritos, todas as preferências (exceções por site, sites
 * mantidos ao limpar, permissões, proxy, DNS…) e as regras pessoais com as listas baixadas.
 * Histórico, cookies e senhas de sites ficam de fora.
 */
export function collectBackup({ bookmarks, store, customFilters, now }: BackupDependencies) {
  const contents: BackupContents = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now().toISOString(),
    bookmarksHtml: exportBookmarksHtml(bookmarks.list()),
    preferences: store.current(),
    customFilters: customFilters.stored() satisfies StoredCustomFilters,
  };
  return JSON.stringify(contents);
}

/**
 * Restaura um backup decifrado. Tudo é conferido antes de gravar a primeira parte: um backup
 * com uma parte ruim não deixa o Glove pela metade.
 */
export async function restoreBackup(
  { bookmarks, store, customFilters }: BackupDependencies,
  text: string,
): Promise<NonNullable<BackupImportResult['restored']>> {
  const contents = parseBackupContents(text);
  if (!contents) throw new GloveFailure('INVALID_INPUT', 'Esse arquivo não é um backup do Glove.');
  const preferences = parsePreferences(contents.preferences);
  const tree = parseBookmarksHtml(contents.bookmarksHtml);
  if (preferences.status === 'invalid' || !tree.ok) {
    throw new GloveFailure('INVALID_INPUT', 'O backup está danificado ou é de um Glove mais novo.');
  }
  const filters = await customFilters.restore(contents.customFilters);
  await savePreferences(store, preferences.preferences);
  const restoredBookmarks = tree.count > 0 ? bookmarks.importTree(RESTORED_FOLDER, tree.items) : 0;
  return {
    bookmarks: restoredBookmarks,
    rules: ruleLines(filters.rules).length,
    lists: filters.lists.length,
  };
}
