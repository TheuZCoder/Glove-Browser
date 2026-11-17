import { GloveFailure } from '../domain/glove-failure';
import type { Preferences } from '../domain/preferences';
import type { Logger, PreferencesRepository } from './ports';

export type PreferencesStore = {
  preferences: PreferencesRepository;
  current: () => Preferences;
  remember: (preferences: Preferences) => void;
  logger: Logger;
};

/**
 * Aplica a mudança às preferências da sessão e grava em disco. Se a gravação falhar, a mudança
 * continua valendo nesta sessão e a UI recebe um erro tipado.
 */
export async function savePreferences(
  store: PreferencesStore,
  change: Partial<Omit<Preferences, 'version'>>,
): Promise<void> {
  const next: Preferences = { ...store.current(), ...change };
  store.remember(next);
  try {
    await store.preferences.save(next);
  } catch (error) {
    store.logger.error('Glove: falha ao salvar preferências.', error);
    throw new GloveFailure('PREFERENCES_WRITE_FAILED', 'Não foi possível salvar a preferência.');
  }
}
