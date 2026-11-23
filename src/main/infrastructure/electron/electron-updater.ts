import type { AppUpdater } from 'electron-updater';
import type { UpdateStatus } from '../../../contracts/settings';
import type { Updater } from '../../application/update-service';

/**
 * `electron-updater` com os releases do GitHub (D-10). Só é carregado na primeira checagem,
 * para não pesar na partida nem existir na memória com a opção desligada. Não manda
 * identificador: o pedido leva só a versão e a plataforma, no caminho dos arquivos.
 */
export function electronUpdater(): Updater {
  const listeners: ((status: UpdateStatus) => void)[] = [];
  const emit = (status: UpdateStatus) => {
    for (const listener of listeners) listener(status);
  };
  let loaded: Promise<AppUpdater> | null = null;

  const load = () => {
    loaded ??= import('electron-updater').then(({ autoUpdater }) => {
      // O padrão escreveria endereços e caminhos no console.
      autoUpdater.logger = null;
      autoUpdater.autoDownload = true;
      autoUpdater.autoInstallOnAppQuit = true;
      autoUpdater.allowPrerelease = false;
      autoUpdater.allowDowngrade = false;
      autoUpdater.on('checking-for-update', () => {
        emit('checking');
      });
      autoUpdater.on('update-not-available', () => {
        emit('idle');
      });
      autoUpdater.on('update-available', () => {
        emit('downloading');
      });
      autoUpdater.on('update-downloaded', () => {
        emit('ready');
      });
      autoUpdater.on('error', () => {
        emit('error');
      });
      return autoUpdater;
    });
    return loaded;
  };

  return {
    async check() {
      const autoUpdater = await load();
      await autoUpdater.checkForUpdates();
    },
    onStatus(listener) {
      listeners.push(listener);
    },
  };
}
