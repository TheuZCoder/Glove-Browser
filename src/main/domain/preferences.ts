import { isRecord } from '../../contracts/guards';
import { normalizeExceptions, type SiteExceptions } from './blocker/site-exceptions';
import { normalizeSitePermissions, type SitePermissions } from './permissions/site-permissions';
import {
  DEFAULT_RESOURCE_PROFILE,
  isResourceProfile,
  type ResourceProfile,
} from './resources/tab-suspension';
import {
  APPEARANCES,
  DEFAULT_APPEARANCE,
  SEARCH_ENGINES,
  type Appearance,
  type SearchEngineId,
} from '../../contracts/settings';
import { normalizeSiteZooms, type SiteZooms } from './zoom/site-zoom';
import { NO_PROXY, type ProxySettings } from '../../contracts/proxy';
import { normalizeProxySettings } from './proxy';
import { SYSTEM_SECURE_DNS, type SecureDnsSettings } from '../../contracts/secure-dns';
import { normalizeSecureDnsSettings } from './secure-dns';
import { CLEAR_ON_EXIT_OFF, type ClearOnExitSettings } from '../../contracts/clear-on-exit';
import { normalizeClearOnExit } from './clear-on-exit';
import type { SearchShortcut } from '../../contracts/search-shortcuts';
import { normalizeSearchShortcuts } from './search-shortcuts';
import {
  DEFAULT_FORGET_SITES_AFTER,
  isForgetSitesAfter,
  type ForgetSitesAfter,
} from '../../contracts/forgotten-sites';
import {
  DEFAULT_ARCHIVE_IDLE_TABS_AFTER,
  isArchiveIdleTabsAfter,
  type ArchiveIdleTabsAfter,
} from '../../contracts/idle-tabs';
import {
  DEFAULT_VIRTUAL_GAMEPAD,
  type VirtualGamepadSettings,
} from '../../contracts/virtual-gamepad';
import { normalizeVirtualGamepad } from './virtual-gamepad/virtual-gamepad';

export const PREFERENCES_VERSION = 30;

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
  /** Apagar cookies e dados dos sites ao fechar (FEAT-046, D-20). Desde a versão 14. */
  clearOnExit: ClearOnExitSettings;
  /** Sites que podem passar do orçamento de CPU (FEAT-053). Desde a versão 15. */
  cpuUnlimitedSites: SiteExceptions;
  /** Domínios que o detector pegou medindo o aparelho e bloqueia (FEAT-057). Desde a versão 16. */
  learnedFingerprinters: SiteExceptions;
  /** Links vindos de outro aplicativo abrem numa aba privada em quarentena (FEAT-058). Desde a versão 17. */
  quarantineExternalLinks: boolean;
  /** Sites em modo cofre: sem terceiros, histórico nem captura de tela (FEAT-060). Desde a versão 18. */
  vaultSites: SiteExceptions;
  /** Tema da interface e dos sites (FEAT-065). Desde a versão 19. */
  appearance: Appearance;
  /** Escurecer sites sem modo escuro; vale ao reiniciar (FEAT-065). Desde a versão 19. */
  forceDarkPages: boolean;
  /** Na bateria, o perfil Equilíbrio usa as regras do Economia (FEAT-080). Desde a versão 20. */
  batterySaver: boolean;
  /** Sites com JavaScript desligado (FEAT-093). Desde a versão 21. */
  scriptsOffSites: SiteExceptions;
  /** Corretor ortográfico do sistema, só no Windows e no macOS (FEAT-099). Desde a versão 22. */
  spellcheck: boolean;
  /** Menos animações nos sites e GIFs que tocam uma vez só; vale ao reiniciar (FEAT-107). Desde a versão 23. */
  lessMotion: boolean;
  /** Faxina dos sites esquecidos: dias sem visita até apagar; `null` desligada (FEAT-108). Desde a versão 24. */
  forgetSitesAfter: ForgetSitesAfter;
  /** O vídeo tocando flutua sozinho ao sair da aba ou minimizar (FEAT-125). Desde a versão 25. */
  autoMiniPlayer: boolean;
  /** Atalhos de busca criados pelo usuário (FEAT-117). Desde a versão 26. */
  searchShortcuts: readonly SearchShortcut[];
  /** Ao abrir, abas restauradas paradas há tantos dias vão para a lista; `null` desligado (FEAT-135). Desde a versão 27. */
  archiveIdleTabsAfter: ArchiveIdleTabsAfter;
  /** Sites com o controle virtual de mouse e teclado (FEAT-152). Desde a versão 28. */
  virtualGamepadSites: SiteExceptions;
  /** Teclas, sensibilidade e eixo do controle virtual (FEAT-152). Desde a versão 28. */
  virtualGamepad: VirtualGamepadSettings;
  /** Barra de favoritos abaixo da barra de endereço (FEAT-162). Desde a versão 29. */
  bookmarksBar: boolean;
  /** Sites com chamadas e jogos na nuvem por UDP fora de proxy (FEAT-163). Desde a versão 30. */
  udpSites: SiteExceptions;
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
  secureDns: SYSTEM_SECURE_DNS,
  clearOnExit: CLEAR_ON_EXIT_OFF,
  cpuUnlimitedSites: [],
  learnedFingerprinters: [],
  quarantineExternalLinks: true,
  vaultSites: [],
  appearance: DEFAULT_APPEARANCE,
  forceDarkPages: false,
  batterySaver: true,
  scriptsOffSites: [],
  spellcheck: false,
  lessMotion: false,
  forgetSitesAfter: DEFAULT_FORGET_SITES_AFTER,
  autoMiniPlayer: true,
  searchShortcuts: [],
  archiveIdleTabsAfter: DEFAULT_ARCHIVE_IDLE_TABS_AFTER,
  virtualGamepadSites: [],
  virtualGamepad: DEFAULT_VIRTUAL_GAMEPAD,
  bookmarksBar: false,
  udpSites: [],
};

export type ParsedPreferences =
  | { status: 'valid'; preferences: Preferences }
  | { status: 'migrated'; preferences: Preferences }
  | { status: 'invalid'; preferences: Preferences };

function isSearchEngine(value: unknown): value is SearchEngineId {
  return typeof value === 'string' && Object.hasOwn(SEARCH_ENGINES, value);
}

function isAppearance(value: unknown): value is Appearance {
  return APPEARANCES.some((appearance) => appearance === value);
}

/** Um campo salvo que não serve: as preferências inteiras voltam ao padrão. */
const REJECT = Symbol('reject');

type Field<T> = {
  /** A versão em que o campo surgiu; antes dela, ele recebe o padrão. */
  since: number;
  /** Lê o valor salvo: o valor a usar, ou `REJECT` se ele não serve. */
  read: (value: unknown) => T | typeof REJECT;
};

type FieldKey = Exclude<keyof Preferences, 'version'>;

const flagSince = (since: number): Field<boolean> => ({
  since,
  read: (value) => (typeof value === 'boolean' ? value : REJECT),
});

/**
 * Como ler cada campo. Os que guardam listas por site só descartam o que for inválido; os
 * demais rejeitam tudo se o valor salvo não servir. A ordem é a do arquivo salvo.
 */
const FIELDS: { [K in FieldKey]: Field<Preferences[K]> } = {
  adblockEnabled: flagSince(0),
  protectionExceptions: {
    since: 2,
    read: (value) => (Array.isArray(value) ? normalizeExceptions(value) : REJECT),
  },
  filterUpdatesEnabled: flagSince(3),
  blockThirdPartyCookies: flagSince(4),
  sitePermissions: { since: 5, read: normalizeSitePermissions },
  resourceProfile: { since: 6, read: (value) => (isResourceProfile(value) ? value : REJECT) },
  searchEngine: {
    since: 7,
    read: (value) => (value === null || isSearchEngine(value) ? value : REJECT),
  },
  askDownloadLocation: flagSince(8),
  restoreSession: flagSince(10),
  autoUpdate: flagSince(11),
  siteZoom: { since: 9, read: normalizeSiteZooms },
  proxy: { since: 12, read: normalizeProxySettings },
  secureDns: { since: 13, read: normalizeSecureDnsSettings },
  clearOnExit: { since: 14, read: normalizeClearOnExit },
  cpuUnlimitedSites: {
    since: 15,
    read: (value) => (Array.isArray(value) ? normalizeExceptions(value) : REJECT),
  },
  learnedFingerprinters: {
    since: 16,
    read: (value) => (Array.isArray(value) ? normalizeExceptions(value) : REJECT),
  },
  quarantineExternalLinks: flagSince(17),
  vaultSites: {
    since: 18,
    read: (value) => (Array.isArray(value) ? normalizeExceptions(value) : REJECT),
  },
  appearance: { since: 19, read: (value) => (isAppearance(value) ? value : REJECT) },
  forceDarkPages: flagSince(19),
  batterySaver: flagSince(20),
  scriptsOffSites: {
    since: 21,
    read: (value) => (Array.isArray(value) ? normalizeExceptions(value) : REJECT),
  },
  spellcheck: flagSince(22),
  lessMotion: flagSince(23),
  forgetSitesAfter: { since: 24, read: (value) => (isForgetSitesAfter(value) ? value : REJECT) },
  autoMiniPlayer: flagSince(25),
  searchShortcuts: {
    since: 26,
    read: (value) => (Array.isArray(value) ? normalizeSearchShortcuts(value) : REJECT),
  },
  archiveIdleTabsAfter: {
    since: 27,
    read: (value) => (isArchiveIdleTabsAfter(value) ? value : REJECT),
  },
  virtualGamepadSites: {
    since: 28,
    read: (value) => (Array.isArray(value) ? normalizeExceptions(value) : REJECT),
  },
  virtualGamepad: { since: 28, read: normalizeVirtualGamepad },
  bookmarksBar: flagSince(29),
  udpSites: {
    since: 30,
    read: (value) => (Array.isArray(value) ? normalizeExceptions(value) : REJECT),
  },
};

const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];

/** Lê um campo do arquivo salvo na `version` dele. */
function readField<K extends FieldKey>(
  raw: Record<string, unknown>,
  version: number,
  key: K,
): Preferences[K] | typeof REJECT {
  const field: Field<Preferences[K]> = FIELDS[key];
  return version < field.since ? DEFAULT_PREFERENCES[key] : field.read(raw[key]);
}

/** A versão do arquivo salvo; o MVP 0.1 não tinha `version` e conta como 0. */
function versionOf(raw: Record<string, unknown>): number | null {
  const version = raw.version ?? 0;
  if (typeof version !== 'number' || !Number.isInteger(version)) return null;
  return version >= 0 && version <= PREFERENCES_VERSION ? version : null;
}

const INVALID: ParsedPreferences = { status: 'invalid', preferences: DEFAULT_PREFERENCES };

/**
 * Interpreta o conteúdo salvo das preferências.
 * - versão atual: usada como está, descartando o que for inválido nas listas por site;
 * - versões anteriores: migradas. Cada campo vale a partir da versão em que surgiu (`since`
 *   em `FIELDS`); antes dela, recebe o padrão;
 * - qualquer outra coisa, inclusive um campo obrigatório ausente ou de tipo errado: inválida.
 *   Volta ao padrão, e o chamador decide como registrar.
 */
export function parsePreferences(raw: unknown): ParsedPreferences {
  if (!isRecord(raw)) return INVALID;
  const version = versionOf(raw);
  if (version === null) return INVALID;

  const preferences: Record<string, unknown> = { version: PREFERENCES_VERSION };
  for (const key of FIELD_KEYS) {
    const value = readField(raw, version, key);
    if (value === REJECT) return INVALID;
    preferences[key] = value;
  }
  return {
    status: version === PREFERENCES_VERSION ? 'valid' : 'migrated',
    // Todo campo de `FIELDS` foi lido acima, com o tipo que a tabela garante.
    preferences: preferences as Preferences,
  };
}
