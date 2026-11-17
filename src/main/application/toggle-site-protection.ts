import type { BlockerService } from './blocker-service';
import type { ProtectionScope } from './ports';
import { savePreferences, type PreferencesStore } from './save-preferences';

export type ToggleSiteProtectionDependencies = PreferencesStore & {
  blocker: BlockerService;
  /** Tipo da janela que pediu a mudança. */
  scope: ProtectionScope;
  /** Site da aba ativa, ou `null` quando ela não mostra uma página web. */
  activeSite: () => string | null;
  reloadActiveTab: () => void;
};

/**
 * Liga ou desliga a proteção só para o site da aba ativa (FEAT-002) e recarrega a aba, porque
 * o que já foi bloqueado ou injetado na página não volta sozinho. Numa janela normal, a lista é
 * salva. Numa janela privada, o ajuste vale só para as janelas privadas e nada é gravado
 * (FEAT-004).
 */
export async function toggleSiteProtection(deps: ToggleSiteProtectionDependencies): Promise<void> {
  const site = deps.activeSite();
  if (site === null) return;
  if (deps.scope === 'private') {
    deps.blocker.toggleSiteInPrivate(site);
    deps.reloadActiveTab();
    return;
  }
  const exceptions = deps.blocker.toggleSite(site);
  deps.reloadActiveTab();
  await savePreferences(deps, { protectionExceptions: exceptions });
}
