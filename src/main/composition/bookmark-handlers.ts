import { BOOKMARK_SOURCES } from '../../contracts/bookmarks';
import { withLookalikeWarning } from '../application/lookalike-warning';
import { toggleBookmark } from '../application/toggle-bookmark';
import type { TabManager } from '../application/tab-manager';
import { GloveFailure } from '../domain/glove-failure';
import {
  findBookmarkSources,
  readBrowserBookmarks,
} from '../infrastructure/bookmarks/browser-bookmarks';
import {
  exportBookmarksFile,
  importBookmarksFile,
} from '../infrastructure/electron/bookmark-files';
import type { SqliteBookmarkRepository } from '../infrastructure/storage/sqlite-bookmark-repository';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type BookmarkHandlerDependencies = {
  /** Abertos em `start`; `null` antes disso e depois de fechar o app. */
  bookmarks: () => SqliteBookmarkRepository | null;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  /** A estrela e a barra aparecem em todas as janelas. */
  publishState: () => void;
  /** A pasta do usuário onde procurar outros navegadores (FEAT-036). */
  importHome: () => string;
};

/** Favorita ou desfavorita a página da aba ativa (FEAT-020). */
export function toggleActiveBookmark(
  tabs: Pick<TabManager, 'activePage'>,
  { bookmarks, publish }: { bookmarks: SqliteBookmarkRepository | null; publish: () => void },
): void {
  if (!bookmarks) return;
  toggleBookmark({
    bookmarks,
    activePage: () => tabs.activePage(),
    // A estrela aparece em todas as janelas que mostram a mesma página.
    publish,
  });
}

/**
 * Criar pasta, renomear e mover. Cada mudança publica o estado: a barra de favoritos de toda
 * janela lê a lista de novo (FEAT-162).
 */
function editHandlers(
  current: BookmarkHandlerDependencies['bookmarks'],
  publishState: () => void,
): Pick<IpcHandlers, 'bookmarks:create-folder' | 'bookmarks:rename' | 'bookmarks:move'> {
  return {
    'bookmarks:create-folder': ({ parentId, title }) => {
      current()?.createFolder(parentId, title || 'Nova pasta');
      publishState();
    },
    'bookmarks:rename': ({ id, title }) => {
      current()?.rename(id, title);
      publishState();
    },
    'bookmarks:move': ({ id, parentId }) => {
      current()?.move(id, parentId);
      publishState();
    },
  };
}

/** Favoritos: lista, pastas, importar e exportar (FEAT-020, FEAT-036). */
export function bookmarkHandlers({
  bookmarks: current,
  runtimeOf,
  publishState,
  importHome,
}: BookmarkHandlerDependencies): Pick<
  IpcHandlers,
  | 'bookmarks:list'
  | 'bookmarks:toggle'
  | 'bookmarks:create-folder'
  | 'bookmarks:rename'
  | 'bookmarks:move'
  | 'bookmarks:remove'
  | 'bookmarks:import'
  | 'bookmarks:sources'
  | 'bookmarks:import-from'
  | 'bookmarks:export'
> {
  return {
    // O aviso de disfarce (FEAT-100) vai junto: a página de favoritos só mostra.
    'bookmarks:list': () => (current()?.list() ?? []).map(withLookalikeWarning),
    'bookmarks:toggle': (_input, sender) => {
      toggleActiveBookmark(runtimeOf(sender).tabs, {
        bookmarks: current(),
        publish: publishState,
      });
    },
    ...editHandlers(current, publishState),
    'bookmarks:remove': (id) => {
      current()?.remove(id);
      publishState();
    },
    'bookmarks:import': async (_input, sender) => {
      const bookmarks = current();
      if (!bookmarks) return { imported: null };
      const result = await importBookmarksFile(runtimeOf(sender).window, bookmarks, 'Importados');
      if (result.imported) publishState();
      return result;
    },
    'bookmarks:sources': () =>
      findBookmarkSources(process.platform, importHome()).map(({ id }) => ({
        id,
        name: BOOKMARK_SOURCES[id],
      })),
    'bookmarks:import-from': (id) => {
      const bookmarks = current();
      if (!bookmarks) return { imported: null };
      const source = findBookmarkSources(process.platform, importHome()).find(
        (candidate) => candidate.id === id,
      );
      if (!source) {
        throw new GloveFailure('INVALID_INPUT', 'Esse navegador não foi encontrado.');
      }
      const parsed = readBrowserBookmarks(source.location);
      if (!parsed.ok) {
        throw new GloveFailure(
          'INVALID_INPUT',
          'Esse navegador tem favoritos demais para importar.',
        );
      }
      if (parsed.count === 0) return { imported: 0 };
      const imported = bookmarks.importTree(`Importados do ${BOOKMARK_SOURCES[id]}`, parsed.items);
      publishState();
      return { imported };
    },
    'bookmarks:export': (_input, sender) => {
      const bookmarks = current();
      return bookmarks
        ? exportBookmarksFile(runtimeOf(sender).window, bookmarks, 'favoritos-glove.html')
        : { exported: false };
    },
  };
}
