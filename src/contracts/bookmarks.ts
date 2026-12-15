import type { LookalikeHost } from './browser-state';

/** Favoritos (FEAT-020, RF-DAT-02). Ficam só neste computador. */
export type BookmarkKind = 'folder' | 'bookmark';

/** Um item da árvore de favoritos. `parentId` nulo é a raiz ("Favoritos"). */
export type BookmarkNode = {
  id: number;
  parentId: number | null;
  kind: BookmarkKind;
  title: string;
  /** Só nos favoritos; `null` nas pastas. */
  url: string | null;
  /** Só quando o domínio imita outro (FEAT-100 §5.4); a página mostra o aviso no lugar dele. */
  lookalike?: LookalikeHost;
};

/**
 * Um item da barra de favoritos (FEAT-162): o que está na raiz, na ordem da página de favoritos.
 * Pastas abrem um menu nativo pelo `id`.
 */
export type BookmarksBarItem = {
  id: number;
  kind: BookmarkKind;
  title: string;
  url: string | null;
};
/** Até tantos itens na barra; o resto aparece em "Todos os favoritos". */
export const MAX_BOOKMARKS_BAR_ITEMS = 100;

/** Abrir o menu de uma pasta da barra (FEAT-162); `id` nulo é a raiz ("Todos os favoritos"). */
export type BookmarkFolderMenuInput = { id: number | null; x: number; y: number };

export type CreateBookmarkFolderInput = { parentId: number | null; title: string };
export type RenameBookmarkInput = { id: number; title: string };
/** Move o item para o fim da pasta `parentId`. */
export type MoveBookmarkInput = { id: number; parentId: number | null };

/** Resultado de importar um arquivo: quantos favoritos entraram; `null` se o usuário desistiu. */
export type BookmarkImportResult = { imported: number | null };
/** Resultado de exportar: `false` se o usuário desistiu. */
export type BookmarkExportResult = { exported: boolean };

export const MAX_BOOKMARK_TITLE_LENGTH = 300;

/** Navegadores de onde dá para importar direto, sem arquivo HTML (FEAT-036). */
export const BOOKMARK_SOURCES = {
  chrome: 'Google Chrome',
  edge: 'Microsoft Edge',
  brave: 'Brave',
  chromium: 'Chromium',
  firefox: 'Firefox',
} as const;
export type BookmarkSourceId = keyof typeof BOOKMARK_SOURCES;
export const BOOKMARK_SOURCE_IDS = Object.keys(BOOKMARK_SOURCES) as BookmarkSourceId[];
export type BookmarkSource = { id: BookmarkSourceId; name: string };
