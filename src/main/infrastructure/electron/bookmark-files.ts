import { promises as fs } from 'node:fs';
import { dialog, type BrowserWindow } from 'electron';
import type { BookmarkExportResult, BookmarkImportResult } from '../../../contracts/bookmarks';
import type { BookmarkRepository } from '../../application/ports';
import { exportBookmarksHtml, parseBookmarksHtml } from '../../domain/bookmarks/netscape-html';
import { GloveFailure } from '../../domain/glove-failure';

/** Arquivos maiores que isto não são lidos: nenhum arquivo de favoritos real chega perto. */
const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const HTML_FILTER = { name: 'HTML', extensions: ['html', 'htm'] };

/**
 * Importa favoritos de um arquivo HTML escolhido pelo usuário (FEAT-020). O arquivo só é lido
 * depois do seletor do sistema; nada é aberto em página nem executado.
 */
export async function importBookmarksFile(
  window: BrowserWindow,
  bookmarks: Pick<BookmarkRepository, 'importTree'>,
  folderTitle: string,
): Promise<BookmarkImportResult> {
  const choice = await dialog.showOpenDialog(window, {
    properties: ['openFile'],
    filters: [HTML_FILTER],
  });
  const [path] = choice.filePaths;
  if (choice.canceled || path === undefined) return { imported: null };

  const { size } = await fs.stat(path);
  if (size > MAX_IMPORT_BYTES) {
    throw new GloveFailure('INVALID_INPUT', 'O arquivo é grande demais para ser de favoritos.');
  }
  const parsed = parseBookmarksHtml(await fs.readFile(path, 'utf8'));
  if (!parsed.ok) {
    throw new GloveFailure('INVALID_INPUT', 'O arquivo tem favoritos demais para importar.');
  }
  if (parsed.count === 0) return { imported: 0 };
  return { imported: bookmarks.importTree(folderTitle, parsed.items) };
}

/** Grava os favoritos em HTML, no lugar que o usuário escolher. */
export async function exportBookmarksFile(
  window: BrowserWindow,
  bookmarks: Pick<BookmarkRepository, 'list'>,
  defaultName: string,
): Promise<BookmarkExportResult> {
  const choice = await dialog.showSaveDialog(window, {
    defaultPath: defaultName,
    filters: [HTML_FILTER],
  });
  if (choice.canceled || !choice.filePath) return { exported: false };
  await fs.writeFile(choice.filePath, exportBookmarksHtml(bookmarks.list()), 'utf8');
  return { exported: true };
}
