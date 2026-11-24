import { normalizeExceptions, type SiteExceptions } from './blocker/site-exceptions';
import { normalizeSitePermissions, type SitePermissions } from './permissions/site-permissions';
import {
  DEFAULT_RESOURCE_PROFILE,
  isResourceProfile,
  type ResourceProfile,
} from './resources/tab-suspension';
import { SEARCH_ENGINES, type SearchEngineId } from '../../contracts/settings';
import { normalizeSiteZooms, type SiteZooms } from './zoom/site-zoom';
import { NO_PROXY, type ProxySettings } from '../../contracts/proxy';
import { normalizeProxySettings } from './proxy';
import { AUTOMATIC_SECURE_DNS, type SecureDnsSettings } from '../../contracts/secure-dns';
import { normalizeSecureDnsSettings } from './secure-dns';

export const PREFERENCES_VERSION = 13;

export type Preferences = {
  version: typeof PREFERENCES_VERSION;
  adblockEnabled: boolean;
  /** Sites com a proteção desligada (FEAT-002). Desde a versão 2. */
  protectionExceptions: SiteExceptions;
  /** Baixar listas de filtros novas periodicamente (FEAT-003, ADR-0005). Desde a versão 3. */
  filterUpdatesEnabled: boolean;
  /** Não enviar nem gravar cookies de terceiros (FEAT-005, ADR-0011). Desde a versão 4. */
  blockThirdPartyCookies: boolean;
  /** Permissões lembradas por site (FEAT-006). Desde a versão 5. */
  sitePermissions: SitePermissions;
  /** Perfil de recursos: quando suspender abas inativas (FEAT-007, D-21). Desde a versão 6. */
  resourceProfile: ResourceProfile;
  /** Buscador escolhido; `null` até o usuário escolher (FEAT-008, D-07). Desde a versão 7. */
  searchEngine: SearchEngineId | null;
  /** Perguntar onde salvar cada download (FEAT-016, RF-DAT-03). Desde a versão 8. */
  askDownloadLocation: boolean;
  /** Reabrir as abas das janelas normais ao iniciar (FEAT-024, RF-NAV-05). Desde a versão 10. */
  restoreSession: boolean;
  /** Baixar e instalar atualizações do Glove sozinho (FEAT-027, D-10). Desde a versão 11. */
  autoUpdate: boolean;
  /** Zoom lembrado por site, só das janelas normais (FEAT-022, RF-NAV-08). Desde a versão 9. */
  siteZoom: SiteZooms;
  /** Proxy das janelas normais e privadas (FEAT-033, ADR-0006). Desde a versão 12. */
  proxy: ProxySettings;
  /** DNS sobre HTTPS (FEAT-040, RF-PRV-12). Desde a versão 13. */
  secureDns: SecureDnsSettings;
};

export const DEFAULT_PREFERENCES: Preferences = {
  version: PREFERENCES_VERSION,
  adblockEnabled: true,
  protectionExceptions: [],
  filterUpdatesEnabled: true,
  blockThirdPartyCookies: true,
  sitePermissions: {},
  resourceProfile: DEFAULT_RESOURCE_PROFILE,
  searchEngine: null,
  askDownloadLocation: true,
  restoreSession: false,
  autoUpdate: true,
  siteZoom: {},
  proxy: NO_PROXY,
  secureDns: AUTOMATIC_SECURE_DNS,
};

export type ParsedPreferences =
  | { status: 'valid'; preferences: Preferences }
  | { status: 'migrated'; preferences: Preferences }
  | { status: 'invalid'; preferences: Preferences };

function isSearchEngine(value: unknown): value is SearchEngineId {
  return typeof value === 'string' && Object.hasOwn(SEARCH_ENGINES, value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const INVALID: ParsedPreferences = { status: 'invalid', preferences: DEFAULT_PREFERENCES };

/**
 * Interpreta o conteúdo salvo das preferências.
 * - versão atual: usada como está, descartando o que for inválido nas listas por site;
 * - versões anteriores (o MVP 0.1 não tinha `version` e conta como 0): migradas. Cada campo
 *   vale a partir da versão em que surgiu; antes dela, recebe o padrão;
 * - qualquer outra coisa, inclusive um campo obrigatório ausente ou de tipo errado: inválida.
 *   Volta ao padrão, e o chamador decide como registrar.
 */
export function parsePreferences(raw: unknown): ParsedPreferences {
  if (!isRecord(raw)) return INVALID;
  const version = raw.version ?? 0;
  if (typeof version !== 'number' || !Number.isInteger(version)) return INVALID;
  if (version < 0 || version > PREFERENCES_VERSION) return INVALID;

  /** Lê um campo booleano que existe desde `since`; `null` quando deveria existir e não serve. */
  const flag = (key: keyof Preferences, since: number): boolean | null => {
    if (version < since) return DEFAULT_PREFERENCES[key] as boolean;
    const value = raw[key];
    return typeof value === 'boolean' ? value : null;
  };

  const adblockEnabled = flag('adblockEnabled', 0);
  const filterUpdatesEnabled = flag('filterUpdatesEnabled', 3);
  const blockThirdPartyCookies = flag('blockThirdPartyCookies', 4);
  const askDownloadLocation = flag('askDownloadLocation', 8);
  const restoreSession = flag('restoreSession', 10);
  const autoUpdate = flag('autoUpdate', 11);
  const exceptions = version < 2 ? [] : raw.protectionExceptions;
  const resourceProfile = version < 6 ? DEFAULT_RESOURCE_PROFILE : raw.resourceProfile;
  const searchEngine = version < 7 ? null : raw.searchEngine;
  if (
    adblockEnabled === null ||
    filterUpdatesEnabled === null ||
    blockThirdPartyCookies === null ||
    askDownloadLocation === null ||
    restoreSession === null ||
    autoUpdate === null ||
    !Array.isArray(exceptions) ||
    !isResourceProfile(resourceProfile) ||
    (searchEngine !== null && !isSearchEngine(searchEngine))
  ) {
    return INVALID;
  }

  return {
    status: version === PREFERENCES_VERSION ? 'valid' : 'migrated',
    preferences: {
      version: PREFERENCES_VERSION,
      adblockEnabled,
      protectionExceptions: normalizeExceptions(exceptions),
      filterUpdatesEnabled,
      blockThirdPartyCookies,
      sitePermissions: version < 5 ? {} : normalizeSitePermissions(raw.sitePermissions),
      resourceProfile,
      searchEngine,
      askDownloadLocation,
      restoreSession,
      autoUpdate,
      siteZoom: version < 9 ? {} : normalizeSiteZooms(raw.siteZoom),
      proxy: version < 12 ? NO_PROXY : normalizeProxySettings(raw.proxy),
      secureDns: version < 13 ? AUTOMATIC_SECURE_DNS : normalizeSecureDnsSettings(raw.secureDns),
    },
  };
}
