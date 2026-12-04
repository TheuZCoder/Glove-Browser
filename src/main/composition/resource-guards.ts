import type { Session } from 'electron';
import type { ExternalPageStatus } from '../../contracts/page-status';
import type { Logger } from '../application/ports';
import type { PreferencesStore } from '../application/save-preferences';
import type { Preferences } from '../domain/preferences';
import { effectiveResourceProfile } from '../domain/resources/battery-saver';
import { electronPowerSource, type PowerSource } from '../infrastructure/electron/power-source';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import { cpuBudgetHandlers, createCpuBudget } from './cpu-budget';
import { createPageDiet } from './page-diet';
import type { BrowserRuntime } from './runtime';
import { createTabSuspension } from './tab-suspension';
import { watchVideoCodecs } from './video-codecs';

export type ResourceGuardSources = {
  runtimes: () => Iterable<BrowserRuntime>;
  sessions: () => Iterable<Session>;
  preferences: () => Preferences;
  store: PreferencesStore;
  publish: () => void;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  /** Bateria ou tomada, para a economia na bateria (FEAT-080); o do Electron, se faltar. */
  power?: PowerSource;
  logger: Logger;
};

/**
 * O que segura o uso de recursos pelo perfil: suspensão de abas (FEAT-007, FEAT-045),
 * orçamento de CPU (FEAT-053), dieta de página (FEAT-059) e vídeo pela placa (FEAT-122). Na
 * bateria, o Equilíbrio usa as regras do Economia (FEAT-080).
 */
export function createResourceGuards(sources: ResourceGuardSources) {
  const { preferences, publish, logger, power = electronPowerSource() } = sources;
  const tabs = () => [...sources.runtimes()].map((runtime) => runtime.tabs);
  const profile = () =>
    effectiveResourceProfile(preferences().resourceProfile, {
      batterySaver: preferences().batterySaver,
      onBattery: power.onBattery(),
    });
  watchVideoCodecs(profile);
  const cpuBudget = createCpuBudget({ tabs, preferences, profile, publish, logger });
  const tabSuspension = createTabSuspension({
    tabs,
    resourceProfile: profile,
    logger,
    // Janela escondida com tudo congelado: o orçamento de CPU para de medir (FEAT-126).
    onWindowFrozen: () => {
      cpuBudget.reschedule();
    },
  });
  const pageDiet = createPageDiet({
    sessions: sources.sessions,
    profile,
    publish,
    runtimeOf: sources.runtimeOf,
  });
  const reschedule = () => {
    tabSuspension.reschedule();
    cpuBudget.reschedule();
    pageDiet.diet.reschedule();
  };
  return {
    cpuBudget,
    tabSuspension,
    /** Liga os avisos de bateria e tomada; depois de `app.whenReady`. */
    startPowerWatch: () => {
      power.start(() => {
        reschedule();
        publish();
      });
    },
    /** A economia na bateria está valendo agora: a UI avisa nas configurações. */
    batterySaving: () => profile() !== preferences().resourceProfile,
    sessionPrepared: pageDiet.sessionPrepared,
    /** O perfil mudou, ou as abas: cada um liga ou desliga o próprio trabalho. */
    reschedule,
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
