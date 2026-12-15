import type { SearchShortcut } from './search-shortcuts';
import type {
  BookmarkExportResult,
  BookmarkSource,
  BookmarkSourceId,
  BookmarkImportResult,
  BookmarkFolderMenuInput,
  BookmarkNode,
  BookmarksBarItem,
  CreateBookmarkFolderInput,
  MoveBookmarkInput,
  RenameBookmarkInput,
} from './bookmarks';
import type { AboutInfo } from './about';
import type { CustomFilters } from './custom-filters';
import type { ConnectionsState } from './connections';
import type { TrackerReport } from './trackers';
import type { SyncStatus } from './sync';
import type { BackupExportResult, BackupImportResult } from './backup';
import type { ForgetSitesAfter, ForgottenSitesReport } from './forgotten-sites';
import type { ArchiveIdleTabsAfter } from './idle-tabs';
import type { PermissionDiary } from './permission-diary';
import type { TabFossil } from './fossil';
import type { SavedTabGroup, SavedTabsResult } from './saved-tabs';
import type { TabMemory, TaskList, TaskTarget } from './tasks';
import type { BrowserState } from './browser-state';
import type { ClearDataInput } from './clear-data';
import type { ClearOnExitSettings } from './clear-on-exit';
import type { AddressSuggestion } from './suggestions';
import type { ExternalProtocolAnswerInput } from './external-protocols';
import type { ScreenShareAnswerInput, ScreenShareSource } from './screen-share';
import type { HistorySearchInput, HistorySearchResult, TopSite } from './history';
import type { PermissionAnswer, PermissionKind } from './permissions';
import type { ProxySettings } from './proxy';
import type { SecureDnsSettings } from './secure-dns';
import type { Appearance, ResourceProfile, SearchEngineId } from './settings';
import type { VirtualGamepadSettings } from './virtual-gamepad';

/** Busca na página da aba ativa: o mesmo texto vai ao próximo (`forward`) ou anterior (FEAT-010). */
export type FindInPageInput = { text: string; forward: boolean };

/** Foto da página (data URL JPEG) para desenhar sob um painel; `null` se não há página. */
/**
 * O que a UI precisa da área da página. `cover`: algo a cobre, e a página sai da janela com uma
 * foto no lugar (BUG-001). `beside`: um painel da barra está aberto, e a página encolhe para o
 * painel ficar ao lado dela, sem pará-la (FEAT-075).
 */
export type PageOverlay = { cover: boolean; beside: boolean };

export type OverlayResult = { snapshot: string | null };

/** Resposta do usuário ao diálogo de permissão `promptId` (FEAT-006). */
export type PermissionAnswerInput = { promptId: number; answer: PermissionAnswer };

/** Permissão lembrada que o usuário quer esquecer (FEAT-008). */
export type PermissionRevokeInput = { site: string; kind: PermissionKind };

/**
 * Canais IPC `<domínio>:<ação>`, declarados uma única vez (ADR-0008).
 * Este arquivo não depende de biblioteca de validação para que o preload continue mínimo.
 */
export const InvokeChannel = {
  getState: 'browser:get-state',
  togglePresenting: 'browser:toggle-presenting',
  toggleGameMode: 'browser:toggle-game-mode',
  openTab: 'tabs:open',
  openTabInBackground: 'tabs:open-in-background',
  activateTab: 'tabs:activate',
  closeTab: 'tabs:close',
  moveTab: 'tabs:move',
  navigate: 'tabs:navigate',
  goBack: 'tabs:back',
  goForward: 'tabs:forward',
  reload: 'tabs:reload',
  stop: 'tabs:stop',
  resetZoom: 'tabs:reset-zoom',
  continueInsecure: 'tabs:continue-insecure',
  findInPage: 'tabs:find',
  stopFindInPage: 'tabs:stop-find',
  openBlockedPopup: 'tabs:open-blocked-popup',
  toggleBlocker: 'blocker:toggle',
  toggleSiteProtection: 'blocker:toggle-site',
  setFilterUpdates: 'blocker:set-filter-updates',
  setOverlay: 'ui:set-overlay',
  openPrivateWindow: 'window:open-private',
  openTorWindow: 'window:open-tor',
  retryTor: 'tor:retry',
  newTorIdentity: 'tor:new-identity',
  answerPermission: 'permissions:answer',
  answerExternalProtocol: 'protocols:answer',
  screenShareSources: 'screen-share:sources',
  answerScreenShare: 'screen-share:answer',
  revokePermission: 'permissions:revoke',
  removeSiteException: 'blocker:remove-exception',
  setSearchEngine: 'settings:set-search-engine',
  setResourceProfile: 'settings:set-resource-profile',
  setThirdPartyCookies: 'settings:set-third-party-cookies',
  setAskDownloadLocation: 'settings:set-ask-download-location',
  setQuarantineExternalLinks: 'settings:set-quarantine-external-links',
  setSpellcheck: 'settings:set-spellcheck',
  setBatterySaver: 'settings:set-battery-saver',
  setRestoreSession: 'settings:set-restore-session',
  setAutoUpdate: 'settings:set-auto-update',
  setProxy: 'settings:set-proxy',
  setSecureDns: 'settings:set-secure-dns',
  setClearOnExit: 'settings:set-clear-on-exit',
  setForgetSitesAfter: 'settings:set-forget-sites-after',
  setArchiveIdleTabsAfter: 'settings:set-archive-idle-tabs-after',
  setSearchShortcuts: 'settings:set-search-shortcuts',
  forgottenSites: 'settings:forgotten-sites',
  setAppearance: 'settings:set-appearance',
  setForceDarkPages: 'settings:set-force-dark-pages',
  setLessMotion: 'settings:set-less-motion',
  setAutoMiniPlayer: 'settings:set-auto-mini-player',
  setBookmarksBar: 'settings:set-bookmarks-bar',
  pauseDownload: 'downloads:pause',
  resumeDownload: 'downloads:resume',
  cancelDownload: 'downloads:cancel',
  retryDownload: 'downloads:retry',
  showDownloadInFolder: 'downloads:show-in-folder',
  clearDownloads: 'downloads:clear',
  searchHistory: 'history:search',
  removeHistoryEntry: 'history:remove',
  clearHistory: 'history:clear',
  topSites: 'history:top-sites',
  hideTopSite: 'history:hide-top-site',
  clearBrowsingData: 'data:clear',
  listBookmarks: 'bookmarks:list',
  listBookmarksBar: 'bookmarks:bar',
  showBookmarkFolderMenu: 'bookmarks:show-folder-menu',
  toggleBookmark: 'bookmarks:toggle',
  createBookmarkFolder: 'bookmarks:create-folder',
  renameBookmark: 'bookmarks:rename',
  moveBookmark: 'bookmarks:move',
  removeBookmark: 'bookmarks:remove',
  importBookmarks: 'bookmarks:import',
  exportBookmarks: 'bookmarks:export',
  exportBackup: 'backup:export',
  importBackup: 'backup:import',
  syncStatus: 'sync:status',
  enableSync: 'sync:enable',
  disableSync: 'sync:disable',
  syncNow: 'sync:now',
  bookmarkSources: 'bookmarks:sources',
  importBookmarksFrom: 'bookmarks:import-from',
  suggestAddresses: 'suggestions:query',
  getAbout: 'app:about',
  getCustomFilters: 'filters:get-custom',
  setCustomRules: 'filters:set-rules',
  addCustomList: 'filters:add-list',
  removeCustomList: 'filters:remove-list',
  listTasks: 'tasks:list',
  suspendTask: 'tasks:suspend',
  closeTask: 'tasks:close',
  tabMemory: 'tasks:tab-memory',
  saveWindowTabs: 'saved-tabs:save-window',
  listSavedTabs: 'saved-tabs:list',
  openSavedTabs: 'saved-tabs:open',
  removeSavedTabs: 'saved-tabs:remove',
  listConnections: 'connections:list',
  getFossil: 'tabs:fossil',
  openReader: 'tabs:open-reader',
  releaseCpu: 'tabs:release-cpu',
  toggleNetworkCut: 'tabs:toggle-network-cut',
  toggleMute: 'tabs:toggle-mute',
  toggleMiniPlayer: 'tabs:toggle-mini-player',
  showTabMenu: 'tabs:show-menu',
  showLinkMenu: 'links:show-menu',
  showAddressMenu: 'address:show-menu',
  showHistoryMenu: 'tabs:show-history-menu',
  splitTab: 'tabs:split',
  unsplitTabs: 'tabs:unsplit',
  dragSplit: 'tabs:drag-split',
  endSplitDrag: 'tabs:end-split-drag',
  setSplitRatio: 'tabs:set-split-ratio',
  openNormally: 'tabs:open-normally',
  releaseDiet: 'tabs:release-diet',
  toggleVault: 'blocker:toggle-vault',
  removeVaultSite: 'settings:remove-vault-site',
  toggleScripts: 'blocker:toggle-scripts',
  removeScriptsOffSite: 'settings:remove-scripts-off-site',
  toggleVirtualGamepad: 'blocker:toggle-virtual-gamepad',
  removeVirtualGamepadSite: 'settings:remove-virtual-gamepad-site',
  toggleUdp: 'blocker:toggle-udp',
  removeUdpSite: 'settings:remove-udp-site',
  setVirtualGamepad: 'settings:set-virtual-gamepad',
  trackerReport: 'insights:trackers',
  permissionDiary: 'insights:permission-diary',
  forgetFingerprinter: 'settings:forget-fingerprinter',
  removeCpuException: 'settings:remove-cpu-exception',
} as const;

export type InvokeChannelName = (typeof InvokeChannel)[keyof typeof InvokeChannel];

export type MoveTabInput = { tabId: number; toIndex: number };

/* eslint-disable @typescript-eslint/no-invalid-void-type -- `void` aqui é o retorno de comandos sem valor. */
/** Entrada e saída de cada canal. Os esquemas em `schemas.ts` precisam concordar com estes tipos. */
export type InvokeContract = {
  'browser:get-state': { input: undefined; output: BrowserState };
  'browser:toggle-presenting': { input: undefined; output: void };
  'browser:toggle-game-mode': { input: undefined; output: void };
  'tabs:open': { input: string | undefined; output: void };
  /** Ctrl+clique ou clique do meio num favorito, no histórico ou na nova guia (FEAT-153). */
  'tabs:open-in-background': { input: string; output: void };
  'tabs:activate': { input: number; output: void };
  'tabs:close': { input: number; output: void };
  /** Arrastar na barra de abas: a aba vai para a posição `toIndex`, a partir de 0 (FEAT-015). */
  'tabs:move': { input: MoveTabInput; output: void };
  'tabs:navigate': { input: string; output: void };
  'tabs:back': { input: undefined; output: void };
  'tabs:forward': { input: undefined; output: void };
  'tabs:reload': { input: undefined; output: void };
  'tabs:stop': { input: undefined; output: void };
  /** Volta o site da aba ativa ao zoom de 100% (FEAT-022). */
  'tabs:reset-zoom': { input: undefined; output: void };
  /** Abre em HTTP o site da aba ativa que não tem HTTPS, depois do aviso (FEAT-011). */
  'tabs:continue-insecure': { input: undefined; output: void };
  'tabs:find': { input: FindInPageInput; output: void };
  'tabs:stop-find': { input: undefined; output: void };
  /** Posição do pop-up em `blockedPopups` da aba ativa (FEAT-009). */
  'tabs:open-blocked-popup': { input: number; output: void };
  'blocker:toggle': { input: undefined; output: void };
  'blocker:toggle-site': { input: undefined; output: void };
  'blocker:set-filter-updates': { input: boolean; output: void };
  'ui:set-overlay': { input: PageOverlay; output: OverlayResult };
  'window:open-private': { input: undefined; output: void };
  /** Janela privada que sai pela rede Tor (FEAT-035). */
  'window:open-tor': { input: undefined; output: void };
  /** Reinicia o tor depois de uma falha. */
  'tor:retry': { input: undefined; output: void };
  'tor:new-identity': { input: undefined; output: void };
  'permissions:answer': { input: PermissionAnswerInput; output: void };
  'protocols:answer': { input: ExternalProtocolAnswerInput; output: void };
  /** Telas e janelas para o pedido de compartilhar a tela que a janela mostra (FEAT-160). */
  'screen-share:sources': { input: number; output: ScreenShareSource[] };
  'screen-share:answer': { input: ScreenShareAnswerInput; output: void };
  'permissions:revoke': { input: PermissionRevokeInput; output: void };
  'blocker:remove-exception': { input: string; output: void };
  'settings:set-search-engine': { input: SearchEngineId; output: void };
  'settings:set-resource-profile': { input: ResourceProfile; output: void };
  'settings:set-third-party-cookies': { input: boolean; output: void };
  'settings:set-ask-download-location': { input: boolean; output: void };
  'settings:set-quarantine-external-links': { input: boolean; output: void };
  'settings:set-spellcheck': { input: boolean; output: void };
  'settings:set-battery-saver': { input: boolean; output: void };
  'settings:set-restore-session': { input: boolean; output: void };
  'settings:set-auto-update': { input: boolean; output: void };
  /** Proxy das janelas normais e privadas (FEAT-033). */
  'settings:set-proxy': { input: ProxySettings; output: void };
  /** DNS sobre HTTPS de todas as janelas (FEAT-040). */
  'settings:set-secure-dns': { input: SecureDnsSettings; output: void };
  'settings:set-clear-on-exit': { input: ClearOnExitSettings; output: void };
  'settings:set-forget-sites-after': { input: ForgetSitesAfter; output: void };
  'settings:set-archive-idle-tabs-after': { input: ArchiveIdleTabsAfter; output: void };
  'settings:set-search-shortcuts': { input: SearchShortcut[]; output: void };
  'settings:forgotten-sites': { input: undefined; output: ForgottenSitesReport };
  'settings:set-appearance': { input: Appearance; output: void };
  'settings:set-force-dark-pages': { input: boolean; output: void };
  'settings:set-less-motion': { input: boolean; output: void };
  'settings:set-auto-mini-player': { input: boolean; output: void };
  /** Mostra ou esconde a barra de favoritos em todas as janelas (FEAT-162). */
  'settings:set-bookmarks-bar': { input: boolean; output: void };
  /** Comandos sobre um download da janela, pelo id da lista (FEAT-016). */
  'downloads:pause': { input: number; output: void };
  'downloads:resume': { input: number; output: void };
  'downloads:cancel': { input: number; output: void };
  /** Baixa de novo, do mesmo endereço, o que falhou ou foi cancelado (FEAT-155). */
  'downloads:retry': { input: number; output: void };
  /** Mostra o arquivo na pasta; o Glove nunca abre o arquivo baixado. */
  'downloads:show-in-folder': { input: number; output: void };
  /** Tira da lista os downloads terminados; os arquivos ficam no disco. */
  'downloads:clear': { input: undefined; output: void };
  /** Histórico local das janelas normais (FEAT-019). */
  'history:search': { input: HistorySearchInput; output: HistorySearchResult };
  'history:remove': { input: number; output: void };
  'history:clear': { input: undefined; output: void };
  'history:top-sites': { input: undefined; output: TopSite[] };
  'history:hide-top-site': { input: string; output: void };
  /** Limpar dados de navegação da sessão normal, por período e site (FEAT-023). */
  'data:clear': { input: ClearDataInput; output: void };
  /** Favoritos (FEAT-020). A árvore inteira, só quando a página de favoritos pede. */
  'bookmarks:list': { input: undefined; output: BookmarkNode[] };
  /** Os itens da raiz, para a barra de favoritos (FEAT-162). */
  'bookmarks:bar': { input: undefined; output: BookmarksBarItem[] };
  /** Menu nativo de uma pasta da barra no ponto dado; `id` nulo é a raiz (FEAT-162). */
  'bookmarks:show-folder-menu': { input: BookmarkFolderMenuInput; output: void };
  /** Favorita, ou tira dos favoritos, a página da aba ativa. */
  'bookmarks:toggle': { input: undefined; output: void };
  'bookmarks:create-folder': { input: CreateBookmarkFolderInput; output: void };
  'bookmarks:rename': { input: RenameBookmarkInput; output: void };
  'bookmarks:move': { input: MoveBookmarkInput; output: void };
  'bookmarks:remove': { input: number; output: void };
  /** Abre o seletor de arquivo do sistema e importa um arquivo HTML de favoritos. */
  'bookmarks:import': { input: undefined; output: BookmarkImportResult };
  /** Abre o "salvar como" do sistema e grava os favoritos em HTML. */
  'bookmarks:export': { input: undefined; output: BookmarkExportResult };
  'backup:export': { input: { password: string }; output: BackupExportResult };
  'backup:import': { input: { password: string }; output: BackupImportResult };
  'sync:status': { input: undefined; output: SyncStatus };
  'sync:enable': { input: { password: string }; output: SyncStatus };
  'sync:disable': { input: undefined; output: SyncStatus };
  'sync:now': { input: undefined; output: SyncStatus };
  /** Navegadores instalados com favoritos para importar (FEAT-036). */
  'bookmarks:sources': { input: undefined; output: BookmarkSource[] };
  /** Importa os favoritos do navegador escolhido, sem arquivo HTML. */
  'bookmarks:import-from': { input: BookmarkSourceId; output: BookmarkImportResult };
  /** O que a barra de endereço sugere para o texto digitado; só dados locais (FEAT-021). */
  'suggestions:query': { input: string; output: AddressSuggestion[] };
  /** Versão e avisos de licença de terceiros (FEAT-028). */
  'app:about': { input: undefined; output: AboutInfo };
  /** Regras e listas personalizadas (FEAT-032). Fora do estado: o texto pode ser grande. */
  'filters:get-custom': { input: undefined; output: CustomFilters };
  'filters:set-rules': { input: string; output: CustomFilters };
  'filters:add-list': { input: string; output: CustomFilters };
  'filters:remove-list': { input: string; output: CustomFilters };
  /** Gerenciador de tarefas (FEAT-031): só é lido enquanto a página está aberta. */
  'tasks:list': { input: undefined; output: TaskList };
  'tasks:suspend': { input: TaskTarget; output: void };
  'tasks:close': { input: TaskTarget; output: void };
  /** Memória da aba `input` desta janela, lida uma vez quando a dica abre (FEAT-118). */
  'tasks:tab-memory': { input: number; output: TabMemory | null };
  /** Abas guardadas (FEAT-120): guarda as da janela que pede, lista, abre e apaga. */
  'saved-tabs:save-window': { input: undefined; output: SavedTabsResult };
  'saved-tabs:list': { input: undefined; output: SavedTabGroup[] };
  'saved-tabs:open': { input: number[]; output: void };
  'saved-tabs:remove': { input: number[]; output: void };
  /** Pedidos do próprio navegador (FEAT-051): só é lido enquanto a página está aberta. */
  'connections:list': { input: undefined; output: ConnectionsState };
  /** Foto e texto da aba ativa suspensa; `null` sem cópia (FEAT-052). */
  'tabs:fossil': { input: undefined; output: TabFossil | null };
  /** Modo leitura da aba ativa; `false` se a página não tem artigo (FEAT-086). */
  'tabs:open-reader': { input: undefined; output: boolean };
  /** Libera do orçamento de CPU o site da aba ativa, de vez (FEAT-053). */
  'tabs:release-cpu': { input: undefined; output: void };
  'tabs:toggle-network-cut': { input: undefined; output: void };
  'tabs:toggle-mute': { input: number; output: void };
  'tabs:toggle-mini-player': { input: undefined; output: void };
  /** Menu do botão direito da aba, pelo id (FEAT-090). */
  'tabs:show-menu': { input: number; output: void };
  /** Menu nativo de um favorito ou de uma entrada do histórico (FEAT-141). */
  'links:show-menu': { input: string; output: void };
  /** Menu do botão direito da barra de endereço, com "Colar e ir" (FEAT-144). */
  'address:show-menu': {
    input: { hasSelection: boolean; hasText: boolean };
    output: void;
  };
  /** Lista de páginas do botão Voltar ou Avançar da aba ativa (FEAT-158). */
  'tabs:show-history-menu': { input: 'back' | 'forward'; output: void };
  /** Tela dividida (FEAT-123): a aba ativa e esta lado a lado. */
  'tabs:split': { input: number; output: void };
  'tabs:unsplit': { input: undefined; output: void };
  /** A divisória foi agarrada; a entrada é a largura da área das páginas, em pixels. */
  'tabs:drag-split': { input: number; output: void };
  'tabs:end-split-drag': { input: undefined; output: void };
  /** Proporção da metade da esquerda, pelo teclado na divisória. */
  'tabs:set-split-ratio': { input: number; output: void };
  'tabs:open-normally': { input: undefined; output: void };
  'tabs:release-diet': { input: undefined; output: void };
  'blocker:toggle-vault': { input: undefined; output: void };
  'settings:remove-vault-site': { input: string; output: void };
  /** Liga ou desliga o JavaScript no site da aba ativa (FEAT-093). */
  'blocker:toggle-scripts': { input: undefined; output: void };
  'settings:remove-scripts-off-site': { input: string; output: void };
  /** Controle virtual de mouse e teclado (FEAT-152). */
  'blocker:toggle-virtual-gamepad': { input: undefined; output: void };
  /** Liga ou desliga UDP para o site da aba ativa, só na janela normal (FEAT-163). */
  'blocker:toggle-udp': { input: undefined; output: void };
  'settings:remove-udp-site': { input: string; output: void };
  'settings:remove-virtual-gamepad-site': { input: string; output: void };
  'settings:set-virtual-gamepad': { input: VirtualGamepadSettings; output: void };
  'insights:trackers': { input: undefined; output: TrackerReport };
  /** Diário de permissões (FEAT-062). */
  'insights:permission-diary': { input: undefined; output: PermissionDiary };
  'settings:forget-fingerprinter': { input: string; output: void };
  /** O site volta a ter orçamento de CPU. */
  'settings:remove-cpu-exception': { input: string; output: void };
};
/* eslint-enable @typescript-eslint/no-invalid-void-type */

export type InvokeInput<C extends InvokeChannelName> = InvokeContract[C]['input'];
export type InvokeOutput<C extends InvokeChannelName> = InvokeContract[C]['output'];

/** Eventos do principal para a UI. */
export const EventChannel = {
  stateChanged: 'browser:state',
  focusAddress: 'browser:focus-address',
  openFind: 'browser:open-find',
  openHistory: 'browser:open-history',
  openBookmarks: 'browser:open-bookmarks',
  openTaskManager: 'browser:open-task-manager',
  openTabSearch: 'browser:open-tab-search',
  openSavedTabs: 'browser:open-saved-tabs',
  openDownloads: 'browser:open-downloads',
  openClearData: 'browser:open-clear-data',
} as const;
