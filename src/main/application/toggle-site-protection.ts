import type { BlockerService } from './blocker-service';
import { savePreferences, type PreferencesStore } from './save-preferences';

export type ToggleSiteProtectionDependencies = PreferencesStore & {
  blocker: BlockerService;
  /** Site da aba ativa, ou `null` quando ela não mostra uma página web. */
  activeSite: () => string | null;
  reloadActiveTab: () => void;
};

/**
 * Liga ou desliga a proteção só para o site da aba ativa (FEAT-002), persiste a lista e recarrega
 * a aba, porque o que já foi bloqueado ou injetado na página não volta sozinho.
 */
export async function toggleSiteProtection(deps: ToggleSiteProtectionDependencies): Promise<void> {
  const site = deps.activeSite();
  if (site === null) return;
  const exceptions = deps.blocker.toggleSite(site);
  deps.reloadActiveTab();
  await savePreferences(deps, { protectionExceptions: exceptions });
}
