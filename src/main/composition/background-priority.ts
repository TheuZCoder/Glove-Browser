import { app, BrowserWindow, webContents } from 'electron';
import { BackgroundPriority } from '../application/background-priority';
import type { TabManager } from '../application/tab-manager';
import { yieldsCpuWhenAway } from '../domain/resources/background-priority';
import type { ResourceProfile } from '../../contracts/settings';
import { watchAppFocus } from '../infrastructure/electron/app-focus';
import {
  canRestoreProcessPriority,
  setProcessLowered,
} from '../infrastructure/electron/process-priority';

export type BackgroundPrioritySources = {
  tabs: () => TabManager[];
  /** O perfil que vale agora, já com a economia na bateria (FEAT-080). */
  profile: () => ResourceProfile;
  /** A página da aba usa câmera ou microfone agora (RF-PRM-04): uma chamada. */
  inCall: (contentsId: number) => boolean;
};

/** Processos das abas que tocam som ou estão numa chamada, de todas as janelas. */
function processesToKeep(sources: BackgroundPrioritySources): Set<number> {
  const pids = new Set<number>();
  for (const manager of sources.tabs()) {
    for (const { contentsId } of manager.taskTabs()) {
      const contents = contentsId === null ? undefined : webContents.fromId(contentsId);
      if (contentsId === null || !contents || contents.isDestroyed()) continue;
      if (contents.isCurrentlyAudible() || sources.inCall(contentsId)) {
        pids.add(contents.getOSProcessId());
      }
    }
  }
  return pids;
}

/** Monta a prioridade baixa com o Glove fora da frente (FEAT-150). */
export function createBackgroundPriority(sources: BackgroundPrioritySources) {
  const priority = new BackgroundPriority({
    supported: canRestoreProcessPriority,
    enabled: () => yieldsCpuWhenAway(sources.profile()),
    processes: () => app.getAppMetrics(),
    keepNormal: () => processesToKeep(sources),
    setLowered: setProcessLowered,
  });
  return {
    reschedule: () => {
      priority.reschedule();
    },
    /** Liga o aviso de foco; depois de `app.whenReady`. */
    start: () => {
      watchAppFocus(
        app,
        () => BrowserWindow.getFocusedWindow() !== null,
        (away) => {
          priority.appAway(away);
        },
      );
    },
  };
}
