import { availableParallelism } from 'node:os';
import { app, webContents, type WebContents } from 'electron';
import { CpuBudgetMonitor } from '../application/cpu-budget-monitor';
import type { Logger } from '../application/ports';
import { siteOf } from '../domain/blocker/site';
import {
  CPU_BUDGET_PERCENT,
  shareProtectionByProcess,
  type CpuSample,
} from '../domain/resources/cpu-budget';
import type { Preferences } from '../domain/preferences';
import type { ResourceProfile } from '../../contracts/settings';
import { setCpuThrottled } from '../infrastructure/electron/cpu-throttle';
import { hasUsedPointerLock } from '../infrastructure/electron/pointer-lock-use';
import { savePreferences, type PreferencesStore } from '../application/save-preferences';
import { normalizeExceptions } from '../domain/blocker/site-exceptions';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';
import { testCpuSampleMs } from './test-switches';

export type CpuBudgetSources = {
  runtimes: () => Iterable<BrowserRuntime>;
  preferences: () => Preferences;
  /** O perfil que vale agora, já com a economia na bateria (FEAT-080). */
  profile: () => ResourceProfile;
  publish: () => void;
  logger: Logger;
};

/**
 * Jogo na frente (FEAT-159): a aba da frente da janela com o foco, com a janela em tela cheia,
 * com o mouse preso desde que a página abriu ou num site do controle virtual (FEAT-152). Uma
 * aba de fundo, ou a janela atrás de outro programa, nunca conta: um minerador escondido segue
 * freado.
 */
function isPlayingInFront(
  { window }: BrowserRuntime,
  contents: WebContents,
  site: string | null,
  preferences: Preferences,
): boolean {
  if (window.isDestroyed() || !window.isFocused()) return false;
  if (window.isFullScreen() || hasUsedPointerLock(contents)) return true;
  return site !== null && preferences.virtualGamepadSites.includes(site);
}

/**
 * Uso de CPU de cada aba aberta, pelo processo da página (FEAT-053). O Electron dá a fração da
 * máquina toda; o orçamento conta em % de um núcleo. Abas do mesmo site podem dividir o
 * processo (FEAT-064).
 */
function sampleTabs(runtimes: Iterable<BrowserRuntime>, preferences: Preferences): CpuSample[] {
  const cores = availableParallelism();
  const cpuByPid = new Map(
    app.getAppMetrics().map(({ pid, cpu }) => [pid, cpu.percentCPUUsage * cores]),
  );
  const readings = [...runtimes].flatMap((runtime) =>
    runtime.tabs.taskTabs().flatMap(({ contentsId, url, isActive }) => {
      const contents = contentsId === null ? undefined : webContents.fromId(contentsId);
      if (contentsId === null || !contents || contents.isDestroyed()) return [];
      const pid = contents.getOSProcessId();
      const site = siteOf(url);
      return [
        {
          contentsId,
          pid,
          site,
          cpuPercent: cpuByPid.get(pid) ?? 0,
          isAudible: contents.isCurrentlyAudible(),
          isPlaying: isActive && isPlayingInFront(runtime, contents, site, preferences),
        },
      ];
    }),
  );
  return shareProtectionByProcess(readings);
}

function withTestInterval(intervalMs: number | null): { intervalMs?: number } {
  return intervalMs === null ? {} : { intervalMs };
}

/** Monta o orçamento de CPU por site com as abas de todas as janelas. */
export function createCpuBudget(sources: CpuBudgetSources): CpuBudgetMonitor {
  return new CpuBudgetMonitor({
    sample: () => sampleTabs(sources.runtimes(), sources.preferences()),
    budgetPercent: () => CPU_BUDGET_PERCENT[sources.profile()],
    isExemptSite: (site) => sources.preferences().cpuUnlimitedSites.includes(site),
    setThrottled: setCpuThrottled,
    // Página congelada não roda (FEAT-095, FEAT-103): com a janela escondida, nada a medir.
    hasPages: () => [...sources.runtimes()].some(({ tabs }) => tabs.freezing.hasAwakePage()),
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
