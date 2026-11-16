import type { BlockerService } from './blocker-service';
import { savePreferences, type PreferencesStore } from './save-preferences';

export type ToggleProtectionDependencies = PreferencesStore & {
  blocker: BlockerService;
  reloadActiveTab: () => void;
};

/**
 * Liga ou desliga o bloqueio global, persiste a escolha e recarrega a aba visível para que a
 * nova política valha já na página atual.
 */
export async function toggleProtection(deps: ToggleProtectionDependencies): Promise<void> {
  const enabled = !deps.blocker.snapshot().enabled;
  deps.blocker.setEnabled(enabled);
  deps.reloadActiveTab();
  await savePreferences(deps, { adblockEnabled: enabled });
}
