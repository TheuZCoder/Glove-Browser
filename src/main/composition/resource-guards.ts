import type { Session } from 'electron';
import type { ExternalPageStatus } from '../../contracts/page-status';
import type { Logger } from '../application/ports';
import type { PreferencesStore } from '../application/save-preferences';
import type { Preferences } from '../domain/preferences';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import { cpuBudgetHandlers, createCpuBudget } from './cpu-budget';
import { createPageDiet } from './page-diet';
import type { BrowserRuntime } from './runtime';
import { createTabSuspension } from './tab-suspension';

export type ResourceGuardSources = {
  runtimes: () => Iterable<BrowserRuntime>;
  sessions: () => Iterable<Session>;
  preferences: () => Preferences;
  store: PreferencesStore;
  publish: () => void;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  logger: Logger;
};

/**
 * O que segura o uso de recursos pelo perfil: suspensão de abas (FEAT-007, FEAT-045),
 * orçamento de CPU (FEAT-053) e dieta de página (FEAT-059).
 */
export function createResourceGuards(sources: ResourceGuardSources) {
  const { preferences, publish, logger } = sources;
  const tabs = () => [...sources.runtimes()].map((runtime) => runtime.tabs);
  const cpuBudget = createCpuBudget({ tabs, preferences, publish, logger });
  const tabSuspension = createTabSuspension({
    tabs,
    resourceProfile: () => preferences().resourceProfile,
    logger,
  });
  const pageDiet = createPageDiet({
    sessions: sources.sessions,
    profile: () => preferences().resourceProfile,
    publish,
    runtimeOf: sources.runtimeOf,
  });
  return {
    cpuBudget,
    tabSuspension,
    sessionPrepared: pageDiet.sessionPrepared,
    /** O perfil mudou, ou as abas: cada um liga ou desliga o próprio trabalho. */
    reschedule: () => {
      tabSuspension.reschedule();
      cpuBudget.reschedule();
      pageDiet.diet.reschedule();
    },
    pageStatusOf: (contentsId: number): ExternalPageStatus => ({
      cpuLimited: cpuBudget.isLimited(contentsId),
      dietTrimmed: pageDiet.diet.trimmedOf(contentsId),
    }),
    handlers: (): Pick<
      IpcHandlers,
      'tabs:release-cpu' | 'settings:remove-cpu-exception' | 'tabs:release-diet'
    > => ({
      ...pageDiet.handlers(),
      ...cpuBudgetHandlers({
        monitor: cpuBudget,
        store: sources.store,
        runtimeOf: sources.runtimeOf,
        publish,
      }),
    }),
  };
}
