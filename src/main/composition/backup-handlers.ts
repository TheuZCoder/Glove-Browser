import { collectBackup, restoreBackup, type BackupDependencies } from '../application/backup';
import { backupFileName } from '../domain/backup/backup-contents';
import { openBackupFile, saveBackupFile } from '../infrastructure/electron/backup-files';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type BackupHandlerDependencies = Omit<BackupDependencies, 'bookmarks'> & {
  /** Abertos em `start`; `null` antes disso e depois de fechar o app. */
  bookmarks: () => BackupDependencies['bookmarks'] | null;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  /** Preferências e favoritos novos aparecem em todas as janelas. */
  publishState: () => void;
};

/** Exportar e importar o backup cifrado (FEAT-111). */
export function backupHandlers({
  bookmarks: current,
  runtimeOf,
  publishState,
  ...rest
}: BackupHandlerDependencies): Pick<IpcHandlers, 'backup:export' | 'backup:import'> {
  const deps = (): BackupDependencies | null => {
    const bookmarks = current();
    return bookmarks ? { ...rest, bookmarks } : null;
  };
  return {
    'backup:export': async ({ password }, sender) => {
      const backup = deps();
      if (!backup) return { exported: false };
      const exported = await saveBackupFile(runtimeOf(sender).window, {
        text: collectBackup(backup),
        password,
        defaultName: backupFileName(rest.now()),
      });
      return { exported };
    },
    'backup:import': async ({ password }, sender) => {
      const backup = deps();
      if (!backup) return { restored: null };
      const text = await openBackupFile(runtimeOf(sender).window, password);
      if (text === null) return { restored: null };
      const restored = await restoreBackup(backup, text);
      publishState();
      return { restored };
    },
  };
}
