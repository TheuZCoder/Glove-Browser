import { GloveFailure } from '../domain/glove-failure';
import type { Preferences } from '../domain/preferences';
import type { BlockerService } from './blocker-service';
import type { Logger, PreferencesRepository } from './ports';

export type ToggleProtectionDependencies = {
  blocker: BlockerService;
  preferences: PreferencesRepository;
  current: () => Preferences;
  remember: (preferences: Preferences) => void;
  reloadActiveTab: () => void;
  logger: Logger;
};

/**
 * Liga ou desliga o bloqueio global, persiste a escolha e recarrega a aba visível para que a
 * nova política valha já na página atual. Se a gravação falhar, a proteção continua no novo
 * estado nesta sessão e a UI recebe um erro tipado.
 */
export async function toggleProtection(deps: ToggleProtectionDependencies): Promise<void> {
  const enabled = !deps.blocker.snapshot().enabled;
  deps.blocker.setEnabled(enabled);
  deps.reloadActiveTab();

  const next: Preferences = { ...deps.current(), adblockEnabled: enabled };
  deps.remember(next);
  try {
    await deps.preferences.save(next);
  } catch (error) {
    deps.logger.error('Glove: falha ao salvar preferências.', error);
    throw new GloveFailure('PREFERENCES_WRITE_FAILED', 'Não foi possível salvar a preferência.');
  }
}
