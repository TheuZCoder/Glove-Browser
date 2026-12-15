import type { SearchShortcut } from './search-shortcuts';
import type { PermissionKind } from './permissions';
import type { ProxySettings } from './proxy';
import type { ClearOnExitSettings } from './clear-on-exit';
import type { ForgetSitesAfter } from './forgotten-sites';
import type { ArchiveIdleTabsAfter } from './idle-tabs';
import type { SecureDnsSettings } from './secure-dns';
import type { VirtualGamepadSettings } from './virtual-gamepad';

/** Buscadores oferecidos (RF-NAV-10, D-07). A ordem é a da tela de escolha. */
export const SEARCH_ENGINES = {
  duckduckgo: { name: 'DuckDuckGo', searchUrl: 'https://duckduckgo.com/?q=' },
  brave: { name: 'Brave Search', searchUrl: 'https://search.brave.com/search?q=' },
  startpage: { name: 'Startpage', searchUrl: 'https://www.startpage.com/do/search?query=' },
  mojeek: { name: 'Mojeek', searchUrl: 'https://www.mojeek.com/search?q=' },
  google: { name: 'Google', searchUrl: 'https://www.google.com/search?q=' },
} as const;

export type SearchEngineId = keyof typeof SEARCH_ENGINES;

export const SEARCH_ENGINE_IDS = Object.keys(SEARCH_ENGINES) as SearchEngineId[];

/** Enquanto o usuário não escolhe, a busca usa este (o mesmo do MVP). */
export const FALLBACK_SEARCH_ENGINE: SearchEngineId = 'duckduckgo';

/**
 * Aparência (FEAT-065): o tema da interface e o esquema de cores que os sites veem em
 * `prefers-color-scheme`. Os valores são os de `nativeTheme.themeSource` do Electron.
 */
export const APPEARANCES = ['system', 'light', 'dark'] as const;

export type Appearance = (typeof APPEARANCES)[number];

/** O Glove nasceu escuro: quem já usa não vê a interface mudar sozinha. */
export const DEFAULT_APPEARANCE: Appearance = 'dark';

/** Perfis de recursos (RF-RES-03, D-21). */
export const RESOURCE_PROFILES = ['economy', 'balanced', 'performance'] as const;

export type ResourceProfile = (typeof RESOURCE_PROFILES)[number];

export type SavedPermission = {
  site: string;
  kind: PermissionKind;
  decision: 'allow' | 'block';
};

/** O que a página de configurações mostra (FEAT-008). */
/** Situação da atualização automática (FEAT-027). */
export const UPDATE_STATUSES = [
  'unsupported',
  'off',
  'idle',
  'checking',
  'downloading',
  'ready',
  'error',
] as const;
export type UpdateStatus = (typeof UPDATE_STATUSES)[number];

export type SettingsState = {
  /** `null` até o usuário escolher: a nova guia mostra a escolha (D-07). */
  searchEngine: SearchEngineId | null;
  resourceProfile: ResourceProfile;
  /** Preferência salva para cookies de terceiros. */
  blockThirdPartyCookies: boolean;
  /** O que vale nesta execução: a opção do Chromium só muda ao reiniciar (ADR-0011). */
  thirdPartyCookiesBlockedNow: boolean;
  /** Decisões de permissão lembradas, por site e permissão, em ordem alfabética. */
  sitePermissions: SavedPermission[];
  /** Perguntar onde salvar cada download (FEAT-016). */
  askDownloadLocation: boolean;
  /** Reabrir as abas das janelas normais ao iniciar (FEAT-024). */
  restoreSession: boolean;
  /** Atualizar o Glove sozinho (FEAT-027, D-10). */
  autoUpdate: boolean;
  /** Onde está a atualização agora; `unsupported` fora do app instalado. */
  updateStatus: UpdateStatus;
  /** Proxy das janelas (FEAT-033). */
  proxy: ProxySettings;
  /** DNS sobre HTTPS (FEAT-040). */
  secureDns: SecureDnsSettings;
  /** Limpar ao sair (FEAT-046). */
  clearOnExit: ClearOnExitSettings;
  /** Faxina dos sites esquecidos: dias sem visita até apagar; `null` desligada (FEAT-108). */
  forgetSitesAfter: ForgetSitesAfter;
  /** Ao abrir, abas restauradas paradas há tantos dias vão para a lista; `null` desligado (FEAT-135). */
  archiveIdleTabsAfter: ArchiveIdleTabsAfter;
  /** Atalhos de busca criados pelo usuário (FEAT-117); os do Glove estão no contrato. */
  searchShortcuts: readonly SearchShortcut[];
  /** Sites liberados do orçamento de CPU, em ordem alfabética (FEAT-053). */
  cpuUnlimitedSites: readonly string[];
  /** Domínios que o detector de fingerprinting aprendeu e bloqueia (FEAT-057). */
  learnedFingerprinters: readonly string[];
  /** Links de outros aplicativos abrem em quarentena (FEAT-058). */
  quarantineExternalLinks: boolean;
  /** Sites em modo cofre, em ordem alfabética (FEAT-060). */
  vaultSites: readonly string[];
  /** Sites com JavaScript desligado, em ordem alfabética (FEAT-093). */
  scriptsOffSites: readonly string[];
  /** Sites com o controle virtual de mouse e teclado, em ordem alfabética (FEAT-152). */
  virtualGamepadSites: readonly string[];
  /** Sites com chamadas e jogos na nuvem por UDP (FEAT-163). */
  udpSites: readonly string[];
  /** Teclas, sensibilidade e eixo do controle virtual (FEAT-152). */
  virtualGamepad: VirtualGamepadSettings;
  /** Corretor ortográfico do sistema ligado (FEAT-099). */
  spellcheck: boolean;
  /** O sistema tem corretor próprio (Windows, macOS); no Linux a opção nem aparece. */
  spellcheckAvailable: boolean;
  /** Tema da interface e dos sites (FEAT-065). */
  appearance: Appearance;
  /** Preferência salva: escurecer sites que não têm modo escuro (FEAT-065). */
  forceDarkPages: boolean;
  /** O que vale nesta execução: a opção do Chromium só muda ao reiniciar. */
  forceDarkPagesNow: boolean;
  /** Preferência salva: menos animações nos sites (FEAT-107). */
  lessMotion: boolean;
  /** O que vale nesta execução: também só muda ao reiniciar. */
  lessMotionNow: boolean;
  /** Na bateria, o Equilíbrio usa as regras do Economia (FEAT-080). */
  batterySaver: boolean;
  /** O vídeo que está tocando flutua sozinho ao trocar de aba, minimizar ou ir para outro programa (FEAT-125). */
  autoMiniPlayer: boolean;
  /** Barra de favoritos abaixo da barra de endereço (FEAT-162); vale em todas as janelas na hora. */
  bookmarksBar: boolean;
  /** A economia na bateria está valendo agora (o computador está fora da tomada). */
  batterySavingNow: boolean;
};
