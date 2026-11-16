export const PREFERENCES_VERSION = 1;

export type Preferences = {
  version: typeof PREFERENCES_VERSION;
  adblockEnabled: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  version: PREFERENCES_VERSION,
  adblockEnabled: true,
};

export type ParsedPreferences =
  | { status: 'valid'; preferences: Preferences }
  | { status: 'migrated'; preferences: Preferences }
  | { status: 'invalid'; preferences: Preferences };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Interpreta o conteúdo salvo das preferências.
 * - versão atual: usada como está;
 * - MVP 0.1 (sem `version`): migrada para a versão atual;
 * - qualquer outra coisa: inválida, e o chamador decide como registrar. Volta ao padrão.
 */
export function parsePreferences(raw: unknown): ParsedPreferences {
  if (!isRecord(raw) || typeof raw.adblockEnabled !== 'boolean') {
    return { status: 'invalid', preferences: DEFAULT_PREFERENCES };
  }
  const preferences: Preferences = {
    version: PREFERENCES_VERSION,
    adblockEnabled: raw.adblockEnabled,
  };
  if (raw.version === PREFERENCES_VERSION) return { status: 'valid', preferences };
  if (raw.version === undefined) return { status: 'migrated', preferences };
  return { status: 'invalid', preferences: DEFAULT_PREFERENCES };
}
