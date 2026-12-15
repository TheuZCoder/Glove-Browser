import type { VirtualGamepadSettings } from './virtual-gamepad';
import type { SearchShortcut } from './search-shortcuts';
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
import type {
  BookmarkExportResult,
  BookmarkImportResult,
  BookmarkNode,
  BookmarksBarItem,
  BookmarkSource,
  BookmarkSourceId,
} from './bookmarks';
import type { BrowserState } from './browser-state';
import type { ClearDataInput } from './clear-data';
import type { AddressSuggestion } from './suggestions';
import type { HistorySearchResult, TopSite } from './history';
import type { OverlayResult, PageOverlay } from './channels';
import type { PermissionAnswer, PermissionKind } from './permissions';
import type { ProxySettings } from './proxy';
import type { SecureDnsSettings } from './secure-dns';
import type { ClearOnExitSettings } from './clear-on-exit';
import type { Appearance, ResourceProfile, SearchEngineId } from './settings';
import type { Result } from './result';
import type { ScreenShareSource } from './screen-share';

export type Unsubscribe = () => void;
type Command = () => Promise<Result<void>>;

/** API exposta pelo preload em `window.glove`. Nunca expõe `ipcRenderer` genérico. */
export type GloveAPI = {
  browser: {
    getState(): Promise<Result<BrowserState>>;
    /** Liga ou desliga o modo tela compartilhada (FEAT-061). */
    togglePresenting: Command;
    /** Liga ou desliga o modo jogo (FEAT-151). */
    toggleGameMode: Command;
    onStateChanged(callback: (state: BrowserState) => void): Unsubscribe;
    onFocusAddress(callback: () => void): Unsubscribe;
    /** Ctrl+F: a UI abre ou foca a barra de busca na página (FEAT-010). */
    onOpenFind(callback: () => void): Unsubscribe;
    /** Ctrl+H: a UI abre a página de histórico (FEAT-019). */
    onOpenHistory(callback: () => void): Unsubscribe;
    /** Ctrl+Shift+O: a UI abre a página de favoritos (FEAT-020). */
    onOpenBookmarks(callback: () => void): Unsubscribe;
    /** Shift+Esc: a UI abre o gerenciador de tarefas (FEAT-031). */
    onOpenTaskManager(callback: () => void): Unsubscribe;
    /** Ctrl+Shift+A abre a busca nas abas (FEAT-106). */
    onOpenTabSearch(callback: () => void): Unsubscribe;
    /** Ctrl+Shift+G (e o menu da aba) guardou as abas: abre a lista (FEAT-120). */
    onOpenSavedTabs(callback: () => void): Unsubscribe;
    /** Ctrl+J abre a lista de downloads, mesmo vazia (FEAT-161). */
    onOpenDownloads(callback: () => void): Unsubscribe;
    /** Ctrl+Shift+Delete abre as configurações em "Limpar dados" (FEAT-161). */
    onOpenClearData(callback: () => void): Unsubscribe;
  };
  tabs: {
    open(address?: string): Promise<Result<void>>;
    /**
     * Abre o endereço numa aba nova sem trocar de aba: Ctrl+clique ou clique do meio num favorito,
     * no histórico ou num site da nova guia (FEAT-153).
     */
    openInBackground(address: string): Promise<Result<void>>;
    activate(tabId: number): Promise<Result<void>>;
    close(tabId: number): Promise<Result<void>>;
    /** Põe a aba na posição `toIndex`, a partir de 0 (FEAT-015). */
    move(tabId: number, toIndex: number): Promise<Result<void>>;
    navigate(address: string): Promise<Result<void>>;
    goBack: Command;
    goForward: Command;
    reload: Command;
    stop: Command;
    resetZoom: Command;
    /** Abre em HTTP o site sem HTTPS da aba ativa, depois do aviso (FEAT-011). */
    continueInsecure: Command;
    /** Busca na página da aba ativa; o mesmo texto vai ao próximo ou anterior (FEAT-010). */
    findInPage(text: string, forward: boolean): Promise<Result<void>>;
    stopFindInPage: Command;
    /** Abre numa aba nova um pop-up que a aba ativa bloqueou (FEAT-009). */
    openBlockedPopup(index: number): Promise<Result<void>>;
    /** Foto e texto da aba ativa suspensa, para ler sem recarregar (FEAT-052). */
    fossil(): Promise<Result<TabFossil | null>>;
    /** Modo leitura da aba ativa: `false` se a página não tem artigo (FEAT-086). */
    openReader(): Promise<Result<boolean>>;
    /** Tira do orçamento de CPU o site da aba ativa (FEAT-053). */
    releaseCpu: Command;
    /** Corta ou devolve a rede da aba ativa (FEAT-054). */
    toggleNetworkCut: Command;
    /** Silencia ou devolve o som da aba (FEAT-077). */
    toggleMute(tabId: number): Promise<Result<void>>;
    /** Abre ou fecha o modo mini do vídeo da aba ativa (FEAT-125). */
    toggleMiniPlayer(): Promise<Result<void>>;
    /** Menu do botão direito da aba (FEAT-090). */
    showMenu(tabId: number): Promise<Result<void>>;
    /** Menu do botão direito de um favorito ou do histórico: aba nova, privada, Tor (FEAT-141). */
    showLinkMenu(url: string): Promise<Result<void>>;
    /** Menu do botão direito da barra de endereço: editar e "Colar e ir" (FEAT-144). */
    showAddressMenu(field: { hasSelection: boolean; hasText: boolean }): Promise<Result<void>>;
    /** Lista de páginas do Voltar ou do Avançar: clique direito ou segurar (FEAT-158). */
    showHistoryMenu(direction: 'back' | 'forward'): Promise<Result<void>>;
    /** Tela dividida (FEAT-123): a aba ativa e esta lado a lado; `unsplit` desfaz. */
    split(tabId: number): Promise<Result<void>>;
    unsplit: Command;
    /** A divisória foi agarrada; o principal segue o mouse até `endSplitDrag` ou soltar o botão. */
    dragSplit(areaWidth: number): Promise<Result<void>>;
    endSplitDrag: Command;
    /** Proporção da metade da esquerda, de 0 a 1 (fica entre 20% e 80%). */
    setSplitRatio(ratio: number): Promise<Result<void>>;
    /** Leva a aba em quarentena para uma janela normal (FEAT-058). */
    openNormally: Command;
    /** Libera o site da aba ativa da dieta de página e recarrega (FEAT-059). */
    releaseDiet: Command;
  };
  blocker: {
    toggle: Command;
    /** Liga ou desliga a proteção só no site da aba ativa (FEAT-002). */
    toggleSite: Command;
    /** Liga ou desliga o modo cofre no site da aba ativa e recarrega (FEAT-060). */
    toggleVault: Command;
    /** JavaScript do site da aba ativa (FEAT-093). */
    toggleScripts: Command;
    /** Controle virtual de mouse e teclado no site da aba ativa, e recarrega (FEAT-152). */
    toggleVirtualGamepad: Command;
    /** Chamadas e jogos na nuvem por UDP no site da aba ativa (FEAT-163). */
    toggleUdp: Command;
    /** Liga ou desliga a atualização automática das listas de filtros (FEAT-003). */
    setFilterUpdates(enabled: boolean): Promise<Result<void>>;
  };
  windows: {
    /** Abre uma janela privada, com sessão em memória (FEAT-004). */
    openPrivate: Command;
    /** Abre uma janela privada que sai pela rede Tor (FEAT-035). */
    openTor: Command;
  };
  tor: {
    /** Reinicia o tor depois de uma falha (FEAT-035). */
    retry: Command;
    /**
     * Nova identidade (FEAT-116): troca esta janela Tor por uma nova, vazia, e reinicia o tor
     * com circuitos novos.
     */
    newIdentity: Command;
  };
  screenShare: {
    /** Telas e janelas para o pedido que a janela mostra; lidas só agora (FEAT-160). */
    sources(promptId: number): Promise<Result<ScreenShareSource[]>>;
    /** `sourceId` `null` cancela; `audio` manda o som do computador junto, se o pedido deixa. */
    answer(promptId: number, sourceId: string | null, audio: boolean): Promise<Result<void>>;
  };
  permissions: {
    /** Responde ao diálogo de permissão da aba ativa (FEAT-006). */
    answer(promptId: number, answer: PermissionAnswer): Promise<Result<void>>;
    /** Esquece uma decisão lembrada (FEAT-008, RF-PRM-03). */
    revoke(site: string, kind: PermissionKind): Promise<Result<void>>;
    /** Quando cada site usou câmera, microfone e as outras permissões (FEAT-062). */
    diary(): Promise<Result<PermissionDiary>>;
  };
  protocols: {
    /** Responde ao pedido da aba ativa para abrir outro aplicativo (FEAT-012). */
    answer(promptId: number, open: boolean): Promise<Result<void>>;
  };
  settings: {
    setSearchEngine(id: SearchEngineId): Promise<Result<void>>;
    setResourceProfile(profile: ResourceProfile): Promise<Result<void>>;
    /** Vale depois de reiniciar o Glove (ADR-0011). */
    setThirdPartyCookies(block: boolean): Promise<Result<void>>;
    /** Religa a proteção num site liberado. */
    removeSiteException(site: string): Promise<Result<void>>;
    /** Perguntar onde salvar cada download (FEAT-016). */
    setAskDownloadLocation(ask: boolean): Promise<Result<void>>;
    setQuarantineExternalLinks(quarantine: boolean): Promise<Result<void>>;
    /** Corretor ortográfico do sistema, só no Windows e no macOS (FEAT-099). */
    setSpellcheck(enabled: boolean): Promise<Result<void>>;
    /** Na bateria, o Equilíbrio usa as regras do Economia (FEAT-080). */
    setBatterySaver(saver: boolean): Promise<Result<void>>;
    setRestoreSession(restore: boolean): Promise<Result<void>>;
    setAutoUpdate(enabled: boolean): Promise<Result<void>>;
    setProxy(proxy: ProxySettings): Promise<Result<void>>;
    setSecureDns(secureDns: SecureDnsSettings): Promise<Result<void>>;
    /** Limpar ao sair; o principal confere os sites (FEAT-046). */
    setClearOnExit(settings: ClearOnExitSettings): Promise<Result<void>>;
    /** Faxina dos sites esquecidos (FEAT-108); `null` desliga. */
    setForgetSitesAfter(days: ForgetSitesAfter): Promise<Result<void>>;
    setArchiveIdleTabsAfter(days: ArchiveIdleTabsAfter): Promise<Result<void>>;
    /** Grava a lista inteira de atalhos de busca do usuário (FEAT-117). */
    setSearchShortcuts(shortcuts: SearchShortcut[]): Promise<Result<void>>;
    forgottenSites(): Promise<Result<ForgottenSitesReport>>;
    /** Tema da interface e dos sites; vale na hora (FEAT-065). */
    setAppearance(appearance: Appearance): Promise<Result<void>>;
    /** Escurecer sites sem modo escuro; vale depois de reiniciar (FEAT-065). */
    setForceDarkPages(force: boolean): Promise<Result<void>>;
    setLessMotion(less: boolean): Promise<Result<void>>;
    /** Vídeo flutua sozinho ao sair da aba ou minimizar (FEAT-125). */
    setAutoMiniPlayer(auto: boolean): Promise<Result<void>>;
    /** Barra de favoritos em todas as janelas (FEAT-162). */
    setBookmarksBar(shown: boolean): Promise<Result<void>>;
    /** O site volta a ter orçamento de CPU (FEAT-053). */
    removeCpuException(site: string): Promise<Result<void>>;
    /** Tira o domínio da lista do detector de fingerprinting (FEAT-057). */
    forgetFingerprinter(site: string): Promise<Result<void>>;
    removeVaultSite(site: string): Promise<Result<void>>;
    removeScriptsOffSite(site: string): Promise<Result<void>>;
    /** Teclas, sensibilidade e eixo do controle virtual (FEAT-152). */
    setVirtualGamepad(settings: VirtualGamepadSettings): Promise<Result<void>>;
    removeVirtualGamepadSite(site: string): Promise<Result<void>>;
    removeUdpSite(site: string): Promise<Result<void>>;
  };
  /** Downloads da janela, pelo id da lista (FEAT-016). */
  downloads: {
    pause(id: number): Promise<Result<void>>;
    resume(id: number): Promise<Result<void>>;
    cancel(id: number): Promise<Result<void>>;
    retry(id: number): Promise<Result<void>>;
    showInFolder(id: number): Promise<Result<void>>;
    clear: Command;
  };
  history: {
    /** Busca no histórico local; `before` nulo começa da visita mais recente (FEAT-019). */
    /** `site` (FEAT-156): só as páginas desse site; `null` ou ausente, todas. */
    search(
      query: string,
      before: number | null,
      site?: string | null,
    ): Promise<Result<HistorySearchResult>>;
    remove(id: number): Promise<Result<void>>;
    clear: Command;
    /** Os sites mais visitados nos últimos 30 dias, para a nova guia (FEAT-096). */
    topSites(): Promise<Result<TopSite[]>>;
    /** Tira o site dos mais visitados; o histórico dele fica. */
    hideTopSite(site: string): Promise<Result<void>>;
  };
  browsingData: {
    /** Limpar dados de navegação por período e site (FEAT-023). */
    clear(input: ClearDataInput): Promise<Result<void>>;
  };
  bookmarks: {
    list(): Promise<Result<BookmarkNode[]>>;
    /** Os itens da raiz, para a barra de favoritos (FEAT-162). */
    bar(): Promise<Result<BookmarksBarItem[]>>;
    /** Menu nativo da pasta no ponto (x, y) da janela; `null` é a raiz (FEAT-162). */
    showFolderMenu(id: number | null, x: number, y: number): Promise<Result<void>>;
    /** Favorita ou tira dos favoritos a página da aba ativa (estrela, Ctrl+D). */
    toggle: Command;
    createFolder(parentId: number | null, title: string): Promise<Result<void>>;
    rename(id: number, title: string): Promise<Result<void>>;
    move(id: number, parentId: number | null): Promise<Result<void>>;
    remove(id: number): Promise<Result<void>>;
    import(): Promise<Result<BookmarkImportResult>>;
    export(): Promise<Result<BookmarkExportResult>>;
    /** Navegadores instalados com favoritos (FEAT-036). */
    sources(): Promise<Result<BookmarkSource[]>>;
    importFrom(source: BookmarkSourceId): Promise<Result<BookmarkImportResult>>;
  };
  /** Backup cifrado com senha num arquivo `.glove` (FEAT-111). */
  backup: {
    export(password: string): Promise<Result<BackupExportResult>>;
    import(password: string): Promise<Result<BackupImportResult>>;
  };
  /** Pasta de sincronização com o mesmo arquivo cifrado (FEAT-112). */
  sync: {
    status(): Promise<Result<SyncStatus>>;
    /** Abre o seletor de pasta; cancelado, devolve o estado de antes. */
    enable(password: string): Promise<Result<SyncStatus>>;
    disable(): Promise<Result<SyncStatus>>;
    now(): Promise<Result<SyncStatus>>;
  };
  suggestions: {
    /** Sugestões para o texto da barra de endereço, do histórico e dos favoritos (FEAT-021). */
    query(text: string): Promise<Result<AddressSuggestion[]>>;
  };
  /** Regras e listas personalizadas do bloqueador (FEAT-032). */
  customFilters: {
    get(): Promise<Result<CustomFilters>>;
    setRules(text: string): Promise<Result<CustomFilters>>;
    addList(url: string): Promise<Result<CustomFilters>>;
    removeList(url: string): Promise<Result<CustomFilters>>;
  };
  tasks: {
    list(): Promise<Result<TaskList>>;
    suspend(target: TaskTarget): Promise<Result<void>>;
    close(target: TaskTarget): Promise<Result<void>>;
    /** Memória da aba desta janela, para a dica dela (FEAT-118). */
    tabMemory(tabId: number): Promise<Result<TabMemory | null>>;
  };
  /** Abas guardadas numa lista (FEAT-120). */
  savedTabs: {
    saveWindow(): Promise<Result<SavedTabsResult>>;
    list(): Promise<Result<SavedTabGroup[]>>;
    open(ids: number[]): Promise<Result<void>>;
    remove(ids: number[]): Promise<Result<void>>;
  };
  /** O que o próprio Glove pediu à rede nesta execução (FEAT-051). */
  connections: {
    list(): Promise<Result<ConnectionsState>>;
  };
  /** "Quem te segue": domínios barrados vistos em vários sites na última semana (FEAT-056). */
  trackers: {
    report(): Promise<Result<TrackerReport>>;
  };
  app: {
    /** Versão e avisos de licença de terceiros, lidos só quando pedidos (FEAT-028). */
    about(): Promise<Result<AboutInfo>>;
  };
  ui: {
    /** Avisa o que a UI precisa da área da página: cobri-la ou um painel ao lado dela. */
    setOverlay(overlay: PageOverlay): Promise<Result<OverlayResult>>;
  };
};
