import { availableParallelism } from 'node:os';
import { app, webContents } from 'electron';
import { CpuBudgetMonitor } from '../application/cpu-budget-monitor';
import type { Logger } from '../application/ports';
import type { TabManager } from '../application/tab-manager';
import { siteOf } from '../domain/blocker/site';
import {
  CPU_BUDGET_PERCENT,
  shareAudioByProcess,
  type CpuSample,
} from '../domain/resources/cpu-budget';
import type { Preferences } from '../domain/preferences';
import type { ResourceProfile } from '../../contracts/settings';
import { setCpuThrottled } from '../infrastructure/electron/cpu-throttle';
import { savePreferences, type PreferencesStore } from '../application/save-preferences';
import { normalizeExceptions } from '../domain/blocker/site-exceptions';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';
import { testCpuSampleMs } from './test-switches';

export type CpuBudgetSources = {
  tabs: () => TabManager[];
  preferences: () => Preferences;
  /** O perfil que vale agora, já com a economia na bateria (FEAT-080). */
  profile: () => ResourceProfile;
  publish: () => void;
  logger: Logger;
};

/**
 * Uso de CPU de cada aba aberta, pelo processo da página (FEAT-053). O Electron dá a fração da
 * máquina toda; o orçamento conta em % de um núcleo. Abas do mesmo site podem dividir o
 * processo (FEAT-064).
 */
function sampleTabs(tabs: readonly TabManager[]): CpuSample[] {
  const cores = availableParallelism();
  const cpuByPid = new Map(
    app.getAppMetrics().map(({ pid, cpu }) => [pid, cpu.percentCPUUsage * cores]),
  );
  const readings = tabs.flatMap((manager) =>
    manager.taskTabs().flatMap(({ contentsId, url }) => {
      const contents = contentsId === null ? undefined : webContents.fromId(contentsId);
      if (contentsId === null || !contents || contents.isDestroyed()) return [];
      const pid = contents.getOSProcessId();
      return [
        {
          contentsId,
          pid,
          site: siteOf(url),
          cpuPercent: cpuByPid.get(pid) ?? 0,
          isAudible: contents.isCurrentlyAudible(),
        },
      ];
    }),
  );
  return shareAudioByProcess(readings);
}

function withTestInterval(intervalMs: number | null): { intervalMs?: number } {
  return intervalMs === null ? {} : { intervalMs };
}

/** Monta o orçamento de CPU por site com as abas de todas as janelas. */
export function createCpuBudget(sources: CpuBudgetSources): CpuBudgetMonitor {
  return new CpuBudgetMonitor({
    sample: () => sampleTabs(sources.tabs()),
    budgetPercent: () => CPU_BUDGET_PERCENT[sources.profile()],
    isExemptSite: (site) => sources.preferences().cpuUnlimitedSites.includes(site),
    setThrottled: setCpuThrottled,
    // Página congelada não roda (FEAT-095, FEAT-103): com a janela escondida, nada a medir.
    hasPages: () => sources.tabs().some((manager) => manager.freezing.hasAwakePage()),
    onChange: sources.publish,
    logger: sources.logger,
    ...withTestInterval(testCpuSampleMs()),
  });
}

export type CpuBudgetHandlerDependencies = {
  monitor: CpuBudgetMonitor;
  store: PreferencesStore;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  publish: () => void;
};

/** Liberar o site da aba ativa do freio, e tirar um site da lista de liberados. */
export function cpuBudgetHandlers({
  monitor,
  store,
  runtimeOf,
  publish,
}: CpuBudgetHandlerDependencies): Pick<
  IpcHandlers,
  'tabs:release-cpu' | 'settings:remove-cpu-exception'
> {
  return {
    'tabs:release-cpu': async (_input, sender) => {
      const site = runtimeOf(sender).tabs.activeSite();
      if (site === null) return;
      const sites = normalizeExceptions([...store.current().cpuUnlimitedSites, site]);
      await savePreferences(store, { cpuUnlimitedSites: sites });
      await monitor.releaseSite(site);
    },
    'settings:remove-cpu-exception': async (site) => {
      const sites = store.current().cpuUnlimitedSites.filter((entry) => entry !== site);
      await savePreferences(store, { cpuUnlimitedSites: sites });
      publish();
    },
  };
}
