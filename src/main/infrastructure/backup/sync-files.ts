import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { SYNC_FILE_NAME } from '../../../contracts/sync';
import type { SyncFolderDependencies } from '../../application/sync-folder';
import { GloveFailure } from '../../domain/glove-failure';

/** O mesmo limite do backup: mais que isto não é um arquivo do Glove. */
const MAX_SYNC_BYTES = 64 * 1024 * 1024;

const isMissing = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** O arquivo da pasta de sincronização no disco (FEAT-112). */
export const syncFiles: SyncFolderDependencies['files'] = {
  modifiedAt: async (path) => {
    try {
      return (await fs.stat(path)).mtimeMs;
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  },
  read: async (path) => {
    const { size } = await fs.stat(path);
    if (size > MAX_SYNC_BYTES) {
      throw new GloveFailure('INVALID_INPUT', 'O arquivo da pasta é grande demais.');
    }
    return fs.readFile(path);
  },
  // Temporário na mesma pasta e depois renomeia: o programa que sincroniza nunca vê meio arquivo.
  write: async (path, bytes) => {
    const temporary = `${path}.${String(process.pid)}.tmp`;
    await fs.writeFile(temporary, bytes);
    await fs.rename(temporary, path);
  },
  isFolder: async (folder) => {
    try {
      return (await fs.stat(folder)).isDirectory();
    } catch {
      return false;
    }
  },
  join: (folder) => join(folder, SYNC_FILE_NAME),
};
