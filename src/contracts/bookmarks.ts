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
};

export type CreateBookmarkFolderInput = { parentId: number | null; title: string };
export type RenameBookmarkInput = { id: number; title: string };
/** Move o item para o fim da pasta `parentId`. */
export type MoveBookmarkInput = { id: number; parentId: number | null };

/** Resultado de importar um arquivo: quantos favoritos entraram; `null` se o usuário desistiu. */
export type BookmarkImportResult = { imported: number | null };
/** Resultado de exportar: `false` se o usuário desistiu. */
export type BookmarkExportResult = { exported: boolean };

export const MAX_BOOKMARK_TITLE_LENGTH = 300;
