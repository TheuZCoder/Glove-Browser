import { MemoryPressureMonitor } from '../application/memory-pressure-monitor';
import { nodeOneShotTimer, SuspensionScheduler } from '../application/suspension-scheduler';
import type { TabManager } from '../application/tab-manager';
import type { Logger } from '../application/ports';
import type { SystemMemory } from '../domain/resources/memory-pressure';
import {
  FREEZE_AFTER_MS,
  SUSPEND_AFTER_MS,
  type ResourceProfile,
} from '../domain/resources/tab-suspension';
import { testFreezeAfterMs, testMemoryPressureMs, testSuspendAfterMs } from './test-switches';

export type TabSuspensionOptions = {
  tabs: () => Iterable<TabManager>;
  resourceProfile: () => ResourceProfile;
  logger: Logger;
};

/** O que o resto do principal vê: as abas ou o perfil mudaram. */
export type TabSuspension = { reschedule(): void };

/** A memória do sistema como o Electron informa (KiB). */
function systemMemory(): SystemMemory {
  const { total, free } = process.getSystemMemoryInfo();
  return { totalKb: total, freeKb: free };
}

/**
 * Suspensão de abas em todas as janelas: por tempo, pelo perfil (FEAT-007, FEAT-041), e por
 * falta de memória do sistema, em qualquer perfil (FEAT-045). Antes de suspender, a aba de fundo
 * é congelada (FEAT-095). Cada um tem um temporizador só.
 */
export function createTabSuspension({
  tabs,
  resourceProfile,
  logger,
}: TabSuspensionOptions): TabSuspension {
  const testLimit = testSuspendAfterMs();
  const byTime = new SuspensionScheduler({
    windows: tabs,
    suspendAfterMs: () => testLimit ?? SUSPEND_AFTER_MS[resourceProfile()],
    now: Date.now,
    timer: nodeOneShotTimer(),
    onError: (error) => {
      logger.error('Glove: falha ao suspender abas.', error);
    },
  });
  const testFreezeMs = testFreezeAfterMs();
  const frozen = new SuspensionScheduler({
    windows: () => [...tabs()].map((manager) => manager.freezing),
    suspendAfterMs: () => testFreezeMs ?? FREEZE_AFTER_MS[resourceProfile()],
    now: Date.now,
    timer: nodeOneShotTimer(),
    onError: (error) => {
      logger.error('Glove: falha ao congelar abas.', error);
    },
  });
  const testPressureMs = testMemoryPressureMs();
  const byMemory = new MemoryPressureMonitor({
    windows: tabs,
    memory: testPressureMs === null ? systemMemory : () => ({ totalKb: 1, freeKb: 0 }),
    now: Date.now,
    timer: nodeOneShotTimer(),
    onError: (error) => {
      logger.error('Glove: falha ao suspender abas por falta de memória.', error);
    },
    ...(testPressureMs !== null && {
      timing: {
        checkMs: testPressureMs,
        recheckMs: testPressureMs,
        minBackgroundMs: testPressureMs,
      },
    }),
  });
  return {
    reschedule: () => {
      byTime.reschedule();
      frozen.reschedule();
      byMemory.reschedule();
    },
  };
}
