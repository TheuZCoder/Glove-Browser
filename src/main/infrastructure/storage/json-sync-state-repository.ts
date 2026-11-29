import { readFileSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import * as v from 'valibot';
import type { SyncFolderDependencies, SyncState } from '../../application/sync-folder';
import type { Logger } from '../../application/ports';

const FILE_VERSION = 1;

const stateSchema = v.object({
  version: v.literal(FILE_VERSION),
  folder: v.pipe(v.string(), v.minLength(1), v.maxLength(4096)),
  lockedKey: v.pipe(v.string(), v.maxLength(4096)),
  base: v.nullable(
    v.object({
      bookmarks: v.array(v.string()),
      preferences: v.string(),
      filters: v.string(),
    }),
  ),
  seenModifiedAt: v.nullable(v.number()),
  lastSyncAt: v.nullable(v.pipe(v.string(), v.maxLength(64))),
});

/** Estado da pasta de sincronização no perfil (FEAT-112). Sem arquivo, a pasta está desligada. */
export function jsonSyncStateRepository(
  path: string,
  logger: Logger,
): SyncFolderDependencies['state'] {
  return {
    load: (): SyncState | null => {
      let content: string;
      try {
        content = readFileSync(path, 'utf8');
      } catch {
        return null;
      }
      const parsed = v.safeParse(
        stateSchema,
        (() => {
          try {
            return JSON.parse(content) as unknown;
          } catch {
            return null;
          }
        })(),
      );
      if (!parsed.success) {
        logger.warn('Glove: estado da sincronização corrompido; a pasta fica desligada.');
        return null;
      }
      const { folder, lockedKey, base, seenModifiedAt, lastSyncAt } = parsed.output;
      return { folder, lockedKey, base, seenModifiedAt, lastSyncAt };
    },
    save: async (state) => {
      if (state === null) {
        await rm(path, { force: true });
        return;
      }
      const temporary = `${path}.${String(process.pid)}.tmp`;
      await mkdir(dirname(path), { recursive: true });
      await writeFile(temporary, JSON.stringify({ version: FILE_VERSION, ...state }));
      await rename(temporary, path);
    },
  };
}
