import { join } from 'node:path';
import type { PermissionKind } from '../../contracts/permissions';
import { PermissionDiary } from '../application/permission-diary';
import type { Logger } from '../application/ports';
import { SqlitePermissionDiaryRepository } from '../infrastructure/storage/sqlite-permission-diary-repository';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type PermissionDiarySources = {
  runtimes: () => Iterable<BrowserRuntime>;
  logger: Logger;
};

/**
 * Diário de permissões (FEAT-062): o arquivo abre na partida e fecha na saída, junto do
 * histórico. Só as janelas normais escrevem; privadas e Tor nunca.
 */
export function createPermissionDiary({ runtimes, logger }: PermissionDiarySources) {
  let repository: SqlitePermissionDiaryRepository | null = null;
  const diary = new PermissionDiary({ repository: () => repository, now: Date.now });
  const isNormal = (contentsId: number) => {
    for (const { tabs, scope, tor } of runtimes()) {
      if (tabs.ownsContents(contentsId)) return scope === 'normal' && !tor;
    }
    return false;
  };
  return {
    diary,
    open(userDataPath: string): void {
      repository = new SqlitePermissionDiaryRepository({
        path: join(userDataPath, 'permission-diary.sqlite'),
        logger,
        now: Date.now,
      });
    },
    close(): void {
      diary.endAll();
      repository?.close();
      repository = null;
    },
    started: (use: { contentsId: number; site: string; kinds: readonly PermissionKind[] }) => {
      if (isNormal(use.contentsId)) diary.started(use.contentsId, use.site, use.kinds);
    },
    ended: (contentsId: number) => {
      diary.ended(contentsId);
    },
    handlers: (): Pick<IpcHandlers, 'insights:permission-diary'> => ({
      'insights:permission-diary': () => diary.read(),
    }),
  };
}
