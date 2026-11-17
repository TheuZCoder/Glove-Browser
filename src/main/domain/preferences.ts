import { normalizeExceptions, type SiteExceptions } from './blocker/site-exceptions';

export const PREFERENCES_VERSION = 2;

export type Preferences = {
  version: typeof PREFERENCES_VERSION;
  adblockEnabled: boolean;
  /** Sites com a proteção desligada (FEAT-002). */
  protectionExceptions: SiteExceptions;
};

export const DEFAULT_PREFERENCES: Preferences = {
  version: PREFERENCES_VERSION,
  adblockEnabled: true,
  protectionExceptions: [],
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
 * - versão atual: usada como está, descartando sites inválidos da lista de exceções;
 * - MVP 0.1 (sem `version`) e versão 1: migradas para a atual, sem exceções;
 * - qualquer outra coisa: inválida, e o chamador decide como registrar. Volta ao padrão.
 */
export function parsePreferences(raw: unknown): ParsedPreferences {
  if (!isRecord(raw) || typeof raw.adblockEnabled !== 'boolean') {
    return { status: 'invalid', preferences: DEFAULT_PREFERENCES };
  }
  if (raw.version === undefined || raw.version === 1) {
    return {
      status: 'migrated',
      preferences: { ...DEFAULT_PREFERENCES, adblockEnabled: raw.adblockEnabled },
    };
  }
  if (raw.version !== PREFERENCES_VERSION || !Array.isArray(raw.protectionExceptions)) {
    return { status: 'invalid', preferences: DEFAULT_PREFERENCES };
  }
  return {
    status: 'valid',
    preferences: {
      version: PREFERENCES_VERSION,
      adblockEnabled: raw.adblockEnabled,
      protectionExceptions: normalizeExceptions(raw.protectionExceptions),
    },
  };
}
