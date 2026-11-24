import type { BlockerService } from './blocker-service';
import { savePreferences, type PreferencesStore } from './save-preferences';

export type SetFilterUpdatesDependencies = PreferencesStore & {
  blocker: BlockerService;
  now: () => number;
};

/**
 * Liga ou desliga a atualização automática das listas de filtros (FEAT-003). Ao ligar, confere
 * na hora se as listas venceram, sem fazer a UI esperar pelo download.
 */
export async function setFilterUpdates(
  deps: SetFilterUpdatesDependencies,
  enabled: boolean,
): Promise<void> {
  deps.blocker.setFilterUpdates(enabled);
  if (enabled) void deps.blocker.updateFiltersIfDue(deps.now());
  await savePreferences(deps, { filterUpdatesEnabled: enabled });
}
