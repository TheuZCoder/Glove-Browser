import { normalizeExceptions, type SiteExceptions } from './blocker/site-exceptions';

export const PREFERENCES_VERSION = 3;

export type Preferences = {
  version: typeof PREFERENCES_VERSION;
  adblockEnabled: boolean;
  /** Sites com a proteção desligada (FEAT-002). */
  protectionExceptions: SiteExceptions;
  /** Baixar listas de filtros novas periodicamente (FEAT-003, ADR-0005). */
  filterUpdatesEnabled: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  version: PREFERENCES_VERSION,
  adblockEnabled: true,
  protectionExceptions: [],
  filterUpdatesEnabled: true,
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
 * - versões anteriores (MVP 0.1 sem `version`, 1 e 2): migradas, e o que não existia na época
 *   recebe o padrão;
 * - qualquer outra coisa: inválida, e o chamador decide como registrar. Volta ao padrão.
 */
export function parsePreferences(raw: unknown): ParsedPreferences {
  if (!isRecord(raw) || typeof raw.adblockEnabled !== 'boolean') {
    return { status: 'invalid', preferences: DEFAULT_PREFERENCES };
  }
  const { version, adblockEnabled } = raw;
  const invalid: ParsedPreferences = { status: 'invalid', preferences: DEFAULT_PREFERENCES };

  if (version === undefined || version === 1) {
    return { status: 'migrated', preferences: { ...DEFAULT_PREFERENCES, adblockEnabled } };
  }
  if (version !== 2 && version !== PREFERENCES_VERSION) return invalid;
  if (!Array.isArray(raw.protectionExceptions)) return invalid;
  const protectionExceptions = normalizeExceptions(raw.protectionExceptions);

  if (version === 2) {
    return {
      status: 'migrated',
      preferences: { ...DEFAULT_PREFERENCES, adblockEnabled, protectionExceptions },
    };
  }
  if (typeof raw.filterUpdatesEnabled !== 'boolean') return invalid;
  return {
    status: 'valid',
    preferences: {
      version: PREFERENCES_VERSION,
      adblockEnabled,
      protectionExceptions,
      filterUpdatesEnabled: raw.filterUpdatesEnabled,
    },
  };
}
