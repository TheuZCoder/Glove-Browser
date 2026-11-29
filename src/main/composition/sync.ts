import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { app, dialog } from 'electron';
import type { SyncStatus } from '../../contracts/sync';
import { SyncFolder, type SyncFolderDependencies } from '../application/sync-folder';
import { syncCipher } from '../infrastructure/backup/sync-cipher';
import { syncFiles } from '../infrastructure/backup/sync-files';
import { jsonSyncStateRepository } from '../infrastructure/storage/json-sync-state-repository';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';
import { backupHandlers } from './backup-handlers';
import { testPlainSyncKey } from './test-switches';

/** A primeira junção espera a partida acabar: não disputa CPU com a primeira página. */
const FIRST_SYNC_DELAY_MS = 10_000;
/** Ao ganhar foco, olha a pasta no máximo a cada 30 s; só decifra se o arquivo mudou. */
const FOCUS_THROTTLE_MS = 30_000;

export type SyncSources = Pick<
  SyncFolderDependencies,
  'bookmarks' | 'store' | 'customFilters' | 'logger'
> & {
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  publishState: () => void;
};

/**
 * Backup (FEAT-111) e pasta de sincronização (FEAT-112): lê e grava o arquivo cifrado ao abrir, ao ganhar foco e
 * ao perder foco. Não vigia a pasta e não acorda sozinha.
 */
export function createSync({ runtimeOf, publishState, ...sources }: SyncSources) {
  let folder: SyncFolder | null = null;
  let lastFocusSync = 0;
  const current = (): SyncFolder => {
    if (!folder) throw new Error('A sincronização ainda não abriu.');
    return folder;
  };
  return {
    start(userData: string): void {
      folder = new SyncFolder({
        ...sources,
        publish: publishState,
        now: () => new Date(),
        files: syncFiles,
        cipher: syncCipher(testPlainSyncKey()),
        state: jsonSyncStateRepository(join(userData, 'sync.json'), sources.logger),
        hash: (text) => createHash('sha256').update(text).digest('hex'),
      });
      folder.load();
      const sync = folder;
      if (sync.status().folder !== null) {
        setTimeout(() => void sync.sync(), FIRST_SYNC_DELAY_MS).unref();
      }
      app.on('browser-window-focus', () => {
        if (sync.status().folder === null || Date.now() - lastFocusSync < FOCUS_THROTTLE_MS) return;
        lastFocusSync = Date.now();
        void sync.sync();
      });
      app.on('browser-window-blur', () => {
        if (sync.status().folder !== null) void sync.sync();
      });
    },
    handlers: (): Pick<
      IpcHandlers,
      | 'sync:status'
      | 'sync:enable'
      | 'sync:disable'
      | 'sync:now'
      | 'backup:export'
      | 'backup:import'
    > => ({
      ...backupHandlers({ ...sources, now: () => new Date(), runtimeOf, publishState }),
      'sync:status': () => current().status(),
      'sync:enable': async ({ password }, sender): Promise<SyncStatus> => {
        const choice = await dialog.showOpenDialog(runtimeOf(sender).window, {
          properties: ['openDirectory', 'createDirectory'],
        });
        const [chosen] = choice.filePaths;
        if (choice.canceled || chosen === undefined) return current().status();
        return current().enable(chosen, password);
      },
      'sync:disable': () => current().disable(),
      'sync:now': async () => {
        await current().sync();
        return current().status();
      },
    }),
  };
}
