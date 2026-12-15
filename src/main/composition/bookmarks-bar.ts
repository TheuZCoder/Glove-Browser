import { setBookmarksBar, type SettingsDependencies } from '../application/settings-commands';
import { bookmarksBarItems, folderMenuEntries } from '../domain/bookmarks/bookmarks-bar';
import { showBookmarksMenu } from '../infrastructure/electron/bookmarks-menu';
import type { SqliteBookmarkRepository } from '../infrastructure/storage/sqlite-bookmark-repository';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';
import { runtimeLookup } from './runtime-lookup';

type Logger = SettingsDependencies['logger'];

/** Abrir um favorito da barra não tem onde avisar a falha: a pessoa vê que nada abriu. */
function openActions({ tabs }: BrowserRuntime, logger: Logger) {
  return {
    open: (url: string) => {
      tabs.navigate(url).catch(() => {
        logger.warn('Glove: o favorito da barra não abriu.');
      });
    },
    openInBackground: (url: string) => {
      try {
        tabs.openInBackground(url);
      } catch {
        logger.warn('Glove: o favorito da barra não abriu: limite de abas atingido.');
      }
    },
  };
}

/**
 * Barra de favoritos (FEAT-162): a preferência, que vale em todas as janelas na hora, os itens
 * da raiz e o menu de uma pasta. Nada fica na memória: a lista é lida do banco a cada pedido.
 * `settings` é lido a cada pedido (as preferências mudam a cada gravação) e `bookmarks` é `null`
 * antes de `start` e depois de fechar o app.
 */
export function createBookmarksBar(
  runtimes: ReadonlyMap<number, BrowserRuntime>,
  settings: () => SettingsDependencies,
  bookmarks: () => Pick<SqliteBookmarkRepository, 'list'> | null,
) {
  const runtimeOf = runtimeLookup(runtimes);
  const relayout = () => {
    for (const { surface } of runtimes.values()) surface.relayout();
  };
  const set = (shown: boolean) => setBookmarksBar(settings(), shown, { relayout });
  return {
    /** Ctrl+Shift+B: inverte a barra em todas as janelas. */
    toggle: () => {
      const current = settings();
      set(!current.current().bookmarksBar).catch(() => {
        current.logger.warn('Glove: não foi possível gravar a barra de favoritos.');
      });
    },
    handlers: (): Pick<
      IpcHandlers,
      'settings:set-bookmarks-bar' | 'bookmarks:bar' | 'bookmarks:show-folder-menu'
    > => ({
      'settings:set-bookmarks-bar': (shown) => set(shown),
      'bookmarks:bar': () => bookmarksBarItems(bookmarks()?.list() ?? []),
      'bookmarks:show-folder-menu': ({ id, x, y }, sender) => {
        const entries = folderMenuEntries(bookmarks()?.list() ?? [], id);
        if (!entries) return;
        const runtime = runtimeOf(sender);
        const actions = openActions(runtime, settings().logger);
        showBookmarksMenu(runtime.window, entries, { x, y }, actions);
      },
    }),
  };
}
