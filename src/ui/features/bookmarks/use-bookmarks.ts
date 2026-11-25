import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BookmarkNode, BookmarkSource } from '../../../contracts/bookmarks';
import type { GloveError, Result } from '../../../contracts/result';
import { t } from '../../i18n';
import { useGloveCall } from '../../shared/use-command';
import { pathTo } from './bookmark-tree';

/**
 * A árvore de favoritos e as ações sobre ela (FEAT-020, FEAT-036). A árvore é pedida ao principal
 * ao abrir e depois de cada mudança, e some da memória da UI quando a página fecha.
 */
export function useBookmarks(onError: (error: GloveError) => void) {
  const text = t.bookmarks;
  const [nodes, setNodes] = useState<BookmarkNode[] | null>(null);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  /** Navegadores encontrados, quando o usuário pede para importar de um (FEAT-036). */
  const [sources, setSources] = useState<BookmarkSource[] | null>(null);
  const call = useGloveCall(onError);
  const { bookmarks } = window.glove;

  const refresh = useCallback(async () => {
    const list = await call(window.glove.bookmarks.list());
    if (list) setNodes(list);
  }, [call]);

  useEffect(() => {
    let active = true;
    void call(window.glove.bookmarks.list()).then((list) => {
      if (active && list) setNodes(list);
    });
    return () => {
      active = false;
    };
  }, [call]);

  const all = useMemo(() => nodes ?? [], [nodes]);
  // A pasta aberta pode ter sido apagada: volta para a raiz.
  const currentId = folderId !== null && all.some((node) => node.id === folderId) ? folderId : null;

  /** Faz a mudança no principal e, se deu certo, lê a árvore de novo. */
  const change = async (request: Promise<Result<void>>) => {
    if ((await call(request)) === null) return;
    await refresh();
  };

  const afterImport = async (
    imported: number | null | undefined,
    message: (n: number) => string,
  ) => {
    if (imported === null || imported === undefined) return;
    setStatus(message(imported));
    await refresh();
  };

  return {
    isLoaded: nodes !== null,
    all,
    currentId,
    children: all.filter((node) => node.parentId === currentId),
    path: pathTo(all, currentId),
    status,
    sources,
    openFolder: setFolderId,
    change,
    async importFile() {
      const result = await call(bookmarks.import());
      await afterImport(result?.imported, text.imported);
    },
    async showSources() {
      const found = await call(bookmarks.sources());
      if (found === null) return;
      setSources(found);
      if (found.length === 0) setStatus(text.noSources);
    },
    async importFrom(source: BookmarkSource) {
      const result = await call(bookmarks.importFrom(source.id));
      if (result?.imported === null || result?.imported === undefined) return;
      setSources(null);
      await afterImport(result.imported, (n) => text.importedFrom(source.name, n));
    },
    async exportFile() {
      const result = await call(bookmarks.export());
      if (result?.exported) setStatus(text.exported);
    },
  };
}

export type BookmarksModel = ReturnType<typeof useBookmarks>;
