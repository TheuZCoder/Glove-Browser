import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  app,
  ipcMain,
  Menu,
  session,
  shell,
  webContents,
  type BrowserWindow,
  type Session,
} from 'electron';
import type { BrowserState } from '../contracts/browser-state';
import type { TaskList } from '../contracts/tasks';
import type { SecureDnsSettings } from '../contracts/secure-dns';
import { buildTaskList } from './domain/resources/task-list';
import { EventChannel } from '../contracts/channels';
import { BlockerService } from './application/blocker-service';
import { DownloadList } from './application/download-list';
import { executeBrowserCommand } from './application/browser-commands';
import { PermissionService } from './application/permission-service';
import type { ProtectionScope } from './application/ports';
import { recordBlockedRequest } from './application/record-blocked-request';
import { HttpExceptions } from './domain/https-first';
import { savePreferences, type PreferencesStore } from './application/save-preferences';
import { memorySiteZoom, withSiteZoom, zoomFor, type SiteZoomStore } from './domain/zoom/site-zoom';
import { setFilterUpdates } from './application/set-filter-updates';
import {
  removeSiteException,
  revokePermission,
  setResourceProfile,
  setSearchEngine,
  setAskDownloadLocation,
  setRestoreSession,
  setAutoUpdate,
  setProxy,
  setSecureDns,
  setThirdPartyCookies,
  type SettingsDependencies,
} from './application/settings-commands';
import { StatePublisher } from './application/state-publisher';
import { TabManager } from './application/tab-manager';
import { toggleProtection } from './application/toggle-protection';
import { toggleSiteProtection } from './application/toggle-site-protection';
import { FILTER_UPDATE_CHECK_MS } from './domain/blocker/filter-updates';
import { hostResolverOptions } from './domain/secure-dns';
import { SUSPEND_AFTER_MS } from './domain/resources/tab-suspension';
import { DEFAULT_PREFERENCES, type Preferences } from './domain/preferences';
import { listDecisions } from './domain/permissions/site-permissions';
import { FALLBACK_SEARCH_ENGINE, SEARCH_ENGINES } from '../contracts/settings';
import { commandForKey, type KeyInput } from './domain/shortcuts';
import { GhosteryBlocker } from './infrastructure/blocker/ghostery-blocker';
import { downloadText } from './infrastructure/blocker/download-text';
import { JsonCustomFiltersRepository } from './infrastructure/storage/json-custom-filters-repository';
import { CustomFiltersService } from './application/custom-filters-service';
import { consoleLogger as logger } from './infrastructure/console-logger';
import { hardenApp } from './infrastructure/electron/app-hardening';
import { createMainWindow } from './infrastructure/electron/main-window';
import { installPermissionGate } from './infrastructure/electron/permission-gate';
import { trackDownloads } from './infrastructure/electron/download-tracker';
import { hardenSession } from './infrastructure/electron/session-hardening';
import { applySessionProxy, defaultProxyConfig } from './infrastructure/electron/session-proxy';
import {
  findBookmarkSources,
  readBrowserBookmarks,
} from './infrastructure/bookmarks/browser-bookmarks';
import { BOOKMARK_SOURCES } from '../contracts/bookmarks';
import { GloveFailure } from './domain/glove-failure';
import {
  bundledTorCommand,
  freeLocalPort,
  torProcessLauncher,
  type TorCommand,
} from './infrastructure/tor/tor-process';
import { TorService } from './application/tor-service';
import { proxyRulesFor } from './domain/proxy';
import { ElectronTabSurface } from './infrastructure/electron/tab-surface';
import { JsonPreferencesRepository } from './infrastructure/storage/json-preferences-repository';
import { SqliteHistoryRepository } from './infrastructure/storage/sqlite-history-repository';
import { SqliteBookmarkRepository } from './infrastructure/storage/sqlite-bookmark-repository';
import { UI_URL } from './infrastructure/electron/ui-files';
import { registerUiScheme, serveUi } from './infrastructure/electron/ui-protocol';
import { JsonSessionRepository } from './infrastructure/storage/json-session-repository';
import { SessionSaver } from './application/session-saver';
import { UpdateService } from './application/update-service';
import { electronUpdater } from './infrastructure/electron/electron-updater';
import type { SavedWindow } from './domain/session/saved-session';
import { exportBookmarksFile, importBookmarksFile } from './infrastructure/electron/bookmark-files';
import { toggleBookmark } from './application/toggle-bookmark';
import { clearBrowsingData } from './application/clear-browsing-data';
import { electronBrowsingData, MAX_CLEAR_ORIGINS } from './infrastructure/electron/browsing-data';
import { siteOf } from './domain/blocker/site';
import { suggestAddresses } from './application/address-suggestions';
import { nodeOneShotTimer, SuspensionScheduler } from './application/suspension-scheduler';
import { isMainFrame, registerIpcRouter, type IpcSender } from './ipc/router';

/**
 * Composition root: cria os adaptadores, injeta nos casos de uso e liga o ciclo de vida do app.
 * Regras ficam em `domain`/`application`; aqui só há montagem.
 */

const BROWSING_PARTITION = 'persist:glove-browsing';

// Antes de `whenReady`: o Electron só aceita esquemas privilegiados nesse momento.
registerUiScheme();
/** Sem o prefixo `persist:`, o Electron mantém a partição só em memória (FEAT-004). */
const PRIVATE_PARTITION_PREFIX = 'glove-private-';
const MAX_TABS = 30;
/** Junta as mudanças de abas antes de gravar a sessão: poucas gravações, quase nada perdido. */
const SESSION_SAVE_DELAY_MS = 2_000;
/** Atualizações: um minuto depois de abrir e, daí, uma vez por dia (D-10). */
const UPDATE_FIRST_CHECK_DELAY_MS = 60_000;
const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Uma janela do navegador: a UI, as abas dela e a sessão em que as abas navegam. */
type BrowserRuntime = {
  window: BrowserWindow;
  tabs: TabManager;
  publisher: StatePublisher<BrowserState>;
  scope: ProtectionScope;
  /** Downloads da sessão da janela: compartilhada pelas normais, própria em cada privada. */
  downloads: DownloadList;
  /** Janela privada que sai pela rede Tor (FEAT-035). */
  tor: boolean;
};

/** Listas de downloads por sessão de navegação (FEAT-016). */
const downloadLists = new Map<Session, DownloadList>();
/**
 * Sessões de navegação abertas e o proxy delas (FEAT-033). A navegação de cada aba espera
 * `proxyReady`, então nenhuma página sai antes de o proxy valer.
 */
const browsingSessions = new Map<
  Session,
  { scope: ProtectionScope; tor: boolean; proxyReady: Promise<void> }
>();

/** Janelas abertas, pela id do WebContents da UI de cada uma (o remetente dos pedidos IPC). */
const runtimes = new Map<number, BrowserRuntime>();
let privateWindowsOpened = 0;
let preferences: Preferences = DEFAULT_PREFERENCES;
/** O que vale nesta execução para cookies de terceiros: só muda ao reiniciar (ADR-0011). */
let thirdPartyCookiesBlockedNow = DEFAULT_PREFERENCES.blockThirdPartyCookies;

const preferencesRepository = new JsonPreferencesRepository(
  join(app.getPath('userData'), 'preferences.json'),
  logger,
);

/** Histórico local (FEAT-019, ADR-0012). Aberto em `start`; só as janelas normais gravam nele. */
let history: SqliteHistoryRepository | null = null;
/**
 * Favoritos (FEAT-020). Valem para as duas janelas: favoritar é sempre um pedido explícito do
 * usuário, como no Firefox. Abertos em `start`.
 */
let bookmarks: SqliteBookmarkRepository | null = null;

/** Abas das janelas normais para a próxima partida, se o usuário ligou a opção (FEAT-024). */
const sessionRepository = new JsonSessionRepository(
  join(app.getPath('userData'), 'session.json'),
  logger,
);
const sessionSaver = new SessionSaver({
  windows: () =>
    [...runtimes.values()].flatMap(({ scope, tabs }) => {
      const saved = scope === 'normal' ? tabs.sessionWindow() : null;
      return saved ? [saved] : [];
    }),
  repository: sessionRepository,
  enabled: () => preferences.restoreSession,
  logger,
  delayMs: SESSION_SAVE_DELAY_MS,
});

/** Nos testes, um script faz o papel do tor; nunca no app instalado (FEAT-035). */
const TEST_TOR_SWITCH = 'glove-test-tor';

function torCommand(): TorCommand {
  if (!app.isPackaged && app.commandLine.hasSwitch(TEST_TOR_SWITCH)) {
    return {
      file: process.execPath,
      args: [app.commandLine.getSwitchValue(TEST_TOR_SWITCH)],
      libraryDirectory: null,
      geoipDirectory: null,
      env: { ELECTRON_RUN_AS_NODE: '1' },
    };
  }
  return bundledTorCommand(
    app.isPackaged
      ? join(process.resourcesPath, 'tor')
      : join(app.getAppPath(), 'resources', 'tor'),
  );
}

/** O processo tor das janelas Tor: só existe enquanto uma delas está aberta (FEAT-035). */
const torService = new TorService({
  launcher: torProcessLauncher(torCommand()),
  freePort: freeLocalPort,
  onChange: () => {
    publishState();
  },
  logger,
});

/**
 * Atualização automática (FEAT-027, D-10). Só no app instalado: em desenvolvimento e nos testes
 * não há para onde atualizar.
 */
const updates = new UpdateService({
  updater: app.isPackaged ? electronUpdater() : null,
  enabled: () => preferences.autoUpdate,
  onChange: () => {
    publishState();
  },
  logger,
  firstDelayMs: UPDATE_FIRST_CHECK_DELAY_MS,
  intervalMs: UPDATE_CHECK_INTERVAL_MS,
});

/** O estado do bloqueador é comum a todas as janelas; todas precisam ser avisadas. */
function publishState(urgency?: Parameters<StatePublisher<BrowserState>['schedule']>[0]): void {
  for (const { publisher } of runtimes.values()) publisher.schedule(urgency);
}

const contentBlocker = new GhosteryBlocker({
  engineCachePath: join(app.getPath('userData'), 'adblock-engine.bin'),
  trackerEngineCachePath: join(app.getPath('userData'), 'tracker-engine.bin'),
  bundledDirectory: app.isPackaged
    ? join(process.resourcesPath, 'filters')
    : join(app.getAppPath(), 'resources', 'filters'),
  logger,
});
const blocker = new BlockerService(contentBlocker, logger, publishState);
/** Regras e listas do usuário (FEAT-032); ficam fora das preferências por serem grandes. */
const customFilters = new CustomFiltersService({
  engine: contentBlocker,
  store: new JsonCustomFiltersRepository(
    join(app.getPath('userData'), 'custom-filters.json'),
    logger,
  ),
  download: (url) => downloadText(url),
  logger,
});
contentBlocker.onRequestBlocked((event) => {
  recordBlockedRequest(event, {
    blocker,
    tabs: {
      recordBlocked: (contentsId, category) =>
        [...runtimes.values()].some(({ tabs }) => tabs.recordBlocked(contentsId, category)),
    },
    publish: publishState,
  });
});

/** HTTP aceito por site (FEAT-011): só na memória; o das janelas privadas some com elas. */
const httpExceptions = new HttpExceptions();
let privateHttpExceptions = new HttpExceptions();

function runtimeOf(sender: IpcSender): BrowserRuntime {
  const runtime = runtimes.get(sender.id);
  if (!runtime) throw new Error('A janela do navegador não está aberta.');
  return runtime;
}

function focusAddressBar({ window }: BrowserRuntime): void {
  if (window.isDestroyed()) return;
  window.webContents.focus();
  window.webContents.send(EventChannel.focusAddress);
}

/** A UI abre a barra de busca e põe o foco nela (FEAT-010). */
function openFindBar({ window }: BrowserRuntime): void {
  if (window.isDestroyed()) return;
  window.webContents.focus();
  window.webContents.send(EventChannel.openFind);
}

/** A UI abre a página de histórico (FEAT-019). */
function openHistoryPage({ window }: BrowserRuntime): void {
  if (window.isDestroyed()) return;
  window.webContents.focus();
  window.webContents.send(EventChannel.openHistory);
}

/** A UI abre o gerenciador de tarefas (FEAT-031). */
function openTaskManagerPage({ window }: BrowserRuntime): void {
  if (window.isDestroyed()) return;
  window.webContents.focus();
  window.webContents.send(EventChannel.openTaskManager);
}

/** Números de cada aba e do navegador, de todas as janelas (FEAT-031). */
function taskList(viewer: BrowserRuntime): TaskList {
  return buildTaskList(
    [...runtimes.entries()].map(([windowId, { scope, tabs }]) => ({
      windowId,
      isPrivate: scope === 'private',
      tabs: tabs.taskTabs(),
    })),
    app.getAppMetrics().map(({ pid, memory, cpu }) => ({
      pid,
      memoryKb: memory.workingSetSize,
      cpuPercent: cpu.percentCPUUsage,
    })),
    (contentsId) => {
      const contents = webContents.fromId(contentsId);
      return contents && !contents.isDestroyed() ? contents.getOSProcessId() : null;
    },
    viewer.scope === 'private',
  );
}

/** A UI abre a página de favoritos (FEAT-020). */
function openBookmarksPage({ window }: BrowserRuntime): void {
  if (window.isDestroyed()) return;
  window.webContents.focus();
  window.webContents.send(EventChannel.openBookmarks);
}

function toggleActiveBookmark({ tabs }: BrowserRuntime): void {
  if (!bookmarks) return;
  toggleBookmark({
    bookmarks,
    activePage: () => tabs.activePage(),
    // A estrela aparece em todas as janelas que mostram a mesma página.
    publish: () => {
      publishState();
    },
  });
}

function handleKeyInput(runtime: BrowserRuntime, input: KeyInput): boolean {
  const command = commandForKey(input);
  if (!command) return false;
  executeBrowserCommand(command, {
    tabs: runtime.tabs,
    focusAddressBar: () => {
      focusAddressBar(runtime);
    },
    openPrivateWindow: () => {
      openBrowserWindow('private');
    },
    openFindBar: () => {
      openFindBar(runtime);
    },
    openHistory: () => {
      openHistoryPage(runtime);
    },
    toggleBookmark: () => {
      toggleActiveBookmark(runtime);
    },
    openBookmarks: () => {
      openBookmarksPage(runtime);
    },
    openTaskManager: () => {
      openTaskManagerPage(runtime);
    },
  });
  return true;
}

function snapshot({ tabs, scope, downloads, tor }: BrowserRuntime): BrowserState {
  return {
    tabs: tabs.snapshot(),
    activeTabId: tabs.activeId,
    isPrivate: scope === 'private',
    blocker: blocker.snapshot(scope),
    permissionPrompt: permissions.promptFor(tabs.activeContentsId()),
    externalProtocolPrompt: tabs.activeExternalPrompt(),
    downloads: downloads.snapshot(),
    proxied: tor || proxyRulesFor(preferences.proxy, scope) !== null,
    tor: tor ? torService.state : null,
    settings: {
      searchEngine: preferences.searchEngine,
      resourceProfile: preferences.resourceProfile,
      blockThirdPartyCookies: preferences.blockThirdPartyCookies,
      thirdPartyCookiesBlockedNow,
      sitePermissions: listDecisions(permissions.savedDecisions),
      askDownloadLocation: preferences.askDownloadLocation,
      restoreSession: preferences.restoreSession,
      autoUpdate: preferences.autoUpdate,
      updateStatus: updates.status,
      proxy: preferences.proxy,
      secureDns: preferences.secureDns,
    },
  };
}

/**
 * Prepara a sessão em que as abas da janela navegam. Toda sessão recebe o endurecimento e o
 * bloqueador antes de carregar a primeira página (spec/02-arquitetura.md §5).
 */
function prepareBrowsingSession(
  scope: ProtectionScope,
  tor: boolean,
): {
  partition: string;
  target: Session;
  downloads: DownloadList;
} {
  const partition =
    scope === 'private'
      ? `${PRIVATE_PARTITION_PREFIX}${++privateWindowsOpened}`
      : BROWSING_PARTITION;
  const target = session.fromPartition(partition);
  // A sessão normal é a mesma para todas as janelas normais; prepará-la de novo é inofensivo.
  hardenSession(target, { appNames: [app.getName()] });
  contentBlocker.addSession(target, scope);
  // Depois do endurecimento, que nega tudo: o portão passa a perguntar pelas sensíveis (FEAT-006).
  installPermissionGate(target, scope, permissions);
  // A navegação espera o proxy por `beforeNavigate`; a falha já é registrada em `applyProxyTo`.
  if (tor) void applyTorProxyTo(target);
  else void applyProxyTo(target, scope);
  return { partition, target, downloads: downloadListFor(target) };
}

/**
 * Aplica o proxy das preferências na sessão. Se falhar, a promessa guardada continua rejeitada
 * e a navegação não sai: melhor não abrir a página do que abrir sem o proxy pedido.
 */
function applyProxyTo(target: Session, scope: ProtectionScope): Promise<void> {
  const proxyReady = applySessionProxy(
    target,
    proxyRulesFor(preferences.proxy, scope),
    defaultProxyConfig(app.commandLine),
  );
  // O erro não vai para o log: a mensagem do Chromium pode trazer o endereço do proxy.
  proxyReady.catch(() => {
    logger.error('Glove: falha ao aplicar o proxy.');
  });
  browsingSessions.set(target, { scope, tor: false, proxyReady });
  return proxyReady;
}

/**
 * Sessão de uma janela Tor (FEAT-035): o proxy aponta para o SOCKS do tor antes do primeiro
 * pedido. Até o tor abrir a porta, um pedido que escape falha em vez de sair direto.
 */
function applyTorProxyTo(target: Session): Promise<void> {
  const proxyReady = torService
    .acquire()
    .then((port) =>
      applySessionProxy(
        target,
        `socks5://127.0.0.1:${String(port)}`,
        defaultProxyConfig(app.commandLine),
      ),
    );
  proxyReady.catch(() => {
    logger.error('Glove: falha ao preparar a janela Tor.');
  });
  browsingSessions.set(target, { scope: 'private', tor: true, proxyReady });
  return proxyReady;
}

/** Reaplica o proxy em toda sessão aberta, depois que o usuário muda a configuração. */
/**
 * DNS sobre HTTPS (FEAT-040). Vale para o processo inteiro, na hora. Janelas com proxy ou Tor
 * não resolvem nomes localmente: o proxy resolve, então o DoH não entra nelas.
 */
function applySecureDns(settings: SecureDnsSettings): void {
  app.configureHostResolver(hostResolverOptions(settings));
}

async function applyProxyToOpenSessions(): Promise<void> {
  await Promise.all(
    [...browsingSessions]
      // As janelas Tor não seguem o proxy das configurações.
      .filter(([, { tor }]) => !tor)
      .map(([target, { scope }]) => applyProxyTo(target, scope)),
  );
}

/** A lista de downloads da sessão, criada (e ligada ao Electron) na primeira janela dela. */
function downloadListFor(target: Session): DownloadList {
  const existing = downloadLists.get(target);
  if (existing) return existing;
  const list = new DownloadList(publishState);
  trackDownloads(target, {
    list,
    askWhereToSave: () => preferences.askDownloadLocation,
    downloadsDirectory: () => app.getPath('downloads'),
    onDownloadFromPage: (contentsId) => {
      for (const { tabs } of runtimes.values()) tabs.downloadStarted(contentsId);
    },
  });
  downloadLists.set(target, list);
  return list;
}

/** Apaga o que a janela privada deixou em memória e solta a sessão (RF-PRV-02). */
function discardPrivateSession(target: Session): void {
  contentBlocker.removeSession(target);
  browsingSessions.delete(target);
  // O que a janela privada ainda baixava é cancelado; o que terminou fica no disco.
  downloadLists.get(target)?.cancelAll();
  downloadLists.delete(target);
  Promise.all([
    target.clearStorageData(),
    target.clearCache(),
    target.clearAuthCache(),
    target.clearHostResolverCache(),
  ]).catch((error: unknown) => {
    logger.error('Glove: falha ao limpar a sessão privada.', error);
  });
  const privateWindowsLeft = [...runtimes.values()].some(({ scope }) => scope === 'private');
  if (!privateWindowsLeft) {
    blocker.forgetPrivateOverrides();
    privateHttpExceptions = new HttpExceptions();
  }
}

function openBrowserWindow(
  scope: ProtectionScope,
  restore?: SavedWindow,
  { tor = false }: { tor?: boolean } = {},
): void {
  const window = createMainWindow({
    preloadPath: join(__dirname, '../preload/index.js'),
    devServerUrl: process.env.ELECTRON_RENDERER_URL,
    uiUrl: UI_URL,
    isPrivate: scope === 'private',
  });
  const { partition, target, downloads } = prepareBrowsingSession(scope, tor);
  const surface = new ElectronTabSurface({
    window,
    partition,
    onKeyInput: (input) => handleKeyInput(runtime, input),
  });
  const tabs = new TabManager({
    surface,
    logger,
    maxTabs: MAX_TABS,
    beforeNavigate: async () => {
      await blocker.settled();
      await browsingSessions.get(target)?.proxyReady;
      // Na janela Tor, a página espera a conexão à rede. Se o tor falhar, a navegação segue e
      // falha no proxy: nunca sai direto.
      if (tor) await torService.whenReady().catch(() => undefined);
    },
    openExternal: (url) => {
      // O esquema foi conferido pela lista do FEAT-012 e o usuário confirmou.
      // O erro não vai para o log: ele traz o endereço, que pode ter e-mail ou telefone.
      shell.openExternal(url).catch(() => {
        logger.warn('Glove: nenhum aplicativo abriu o endereço externo.');
      });
    },
    searchUrl: () => SEARCH_ENGINES[preferences.searchEngine ?? FALLBACK_SEARCH_ENGINE].searchUrl,
    // Lido a cada uso: a lista privada é trocada quando a última janela privada fecha.
    httpExceptions: {
      allow: (host) => {
        (scope === 'private' ? privateHttpExceptions : httpExceptions).allow(host);
      },
      isAllowed: (host) =>
        (scope === 'private' ? privateHttpExceptions : httpExceptions).isAllowed(host),
    },
    removesTrackingParams: (url) => blocker.protects(url, scope),
    usesCameraOrMicrophone: (contentsId, url) =>
      permissions.usesCameraOrMicrophone(contentsId, url, scope),
    mediaCaptureOf: (contentsId) => permissions.mediaCaptureOf(contentsId),
    // Janela privada não grava histórico (RF-PRV-02).
    ...(scope === 'normal' && history && { history }),
    isBookmarked: (url) => bookmarks?.isBookmarked(url) ?? false,
    siteZoom: scope === 'private' ? memorySiteZoom() : normalSiteZoom,
    onChange: () => {
      publisher.schedule();
      if (scope === 'normal') sessionSaver.schedule();
      tabSuspension.reschedule();
    },
  });
  const publisher = new StatePublisher(
    () => snapshot(runtime),
    (state) => {
      if (!window.isDestroyed() && !window.webContents.isDestroyed()) {
        window.webContents.send(EventChannel.stateChanged, state);
      }
    },
  );
  const runtime: BrowserRuntime = { window, tabs, publisher, scope, downloads, tor };
  const senderId = window.webContents.id;
  runtimes.set(senderId, runtime);

  window.webContents.on('before-input-event', (event, input) => {
    if (handleKeyInput(runtime, input)) event.preventDefault();
  });
  window.webContents.on('did-finish-load', () => {
    publisher.flush();
  });
  // Antes de as abas fecharem: a última janela normal deixa as abas dela para a próxima vez.
  window.on('close', () => {
    if (scope !== 'normal') return;
    const otherNormal = [...runtimes.values()].some(
      (other) => other !== runtime && other.scope === 'normal',
    );
    if (!otherNormal) sessionSaver.freeze();
  });
  window.on('closed', () => {
    publisher.dispose();
    tabs.destroyAll();
    runtimes.delete(senderId);
    tabSuspension.reschedule();
    if (scope === 'private') discardPrivateSession(target);
    if (tor) torService.release();
  });
  if (scope === 'normal') sessionSaver.resume();
  if (restore) tabs.restore(restore);
  else tabs.open();
}

const preferencesStore: PreferencesStore = {
  preferences: preferencesRepository,
  current: () => preferences,
  remember: (next) => (preferences = next),
  logger,
};

/** Cookies, dados e cache das janelas normais, para "Limpar dados de navegação" (FEAT-023). */
const normalBrowsingData = electronBrowsingData({
  // A sessão só existe depois que o app fica pronto.
  session: () => session.fromPartition(BROWSING_PARTITION),
  knownOrigins: (site) => {
    const origins = new Set(history?.originsOf(site, MAX_CLEAR_ORIGINS) ?? []);
    for (const { tabs, scope } of runtimes.values()) {
      if (scope !== 'normal') continue;
      for (const { url } of tabs.snapshot()) {
        if (siteOf(url) === site) origins.add(new URL(url).origin);
      }
    }
    return [...origins];
  },
});

/** Zoom por site das janelas normais, guardado nas preferências (FEAT-022). */
const normalSiteZoom: SiteZoomStore = {
  get: (site) => zoomFor(preferences.siteZoom, site),
  set: (site, factor) => {
    // `savePreferences` já registra a falha; o zoom continua valendo nesta sessão.
    savePreferences(preferencesStore, {
      siteZoom: withSiteZoom(preferences.siteZoom, site, factor),
    }).catch(() => undefined);
  },
};

const permissions = new PermissionService({
  save: (sitePermissions) => savePreferences(preferencesStore, { sitePermissions }),
  onChange: publishState,
});

/** Confere as listas logo depois da carga e, daí em diante, de hora em hora (FEAT-003). */
function scheduleFilterUpdates(): void {
  const check = () => {
    void blocker.updateFiltersIfDue(Date.now());
    // As listas do usuário seguem o mesmo interruptor das embutidas (FEAT-003, ADR-0005).
    if (preferences.filterUpdatesEnabled) void customFilters.refreshIfDue();
  };
  void blocker.settled().then(check);
  setInterval(check, FILTER_UPDATE_CHECK_MS).unref();
}

/** Nos testes, a pasta do usuário onde procurar outros navegadores (FEAT-036). */
const TEST_HOME_SWITCH = 'glove-test-home';

function importHome(): string {
  if (!app.isPackaged && app.commandLine.hasSwitch(TEST_HOME_SWITCH)) {
    return app.commandLine.getSwitchValue(TEST_HOME_SWITCH);
  }
  return app.getPath('home');
}

/**
 * Opção só para os testes E2E (fora do app empacotado): suspende abas depois de poucos
 * milissegundos em vez de esperar o perfil.
 */
const TEST_SUSPEND_SWITCH = 'glove-test-suspend-after-ms';

function testSuspendAfterMs(): number | null {
  if (app.isPackaged || !app.commandLine.hasSwitch(TEST_SUSPEND_SWITCH)) return null;
  const value = Number(app.commandLine.getSwitchValue(TEST_SUSPEND_SWITCH));
  return Number.isInteger(value) && value > 0 ? value : null;
}

const testSuspendLimit = testSuspendAfterMs();

/**
 * Suspensão de abas inativas em todas as janelas (FEAT-007). Um temporizador só, armado para o
 * próximo prazo, em vez de conferir a cada minuto (FEAT-041).
 */
const tabSuspension = new SuspensionScheduler({
  windows: () => [...runtimes.values()].map(({ tabs }) => tabs),
  suspendAfterMs: () => testSuspendLimit ?? SUSPEND_AFTER_MS[preferences.resourceProfile],
  now: Date.now,
  timer: nodeOneShotTimer(),
  onError: (error) => {
    logger.error('Glove: falha ao suspender abas.', error);
  },
});

const settingsDeps = (): SettingsDependencies => ({
  ...preferencesStore,
  blocker,
  permissions,
  publish: () => {
    publishState();
    // O perfil de recursos muda o prazo da suspensão.
    tabSuspension.reschedule();
  },
});

function registerIpc(): void {
  registerIpcRouter({
    registrar: ipcMain,
    logger,
    isTrustedSender: (sender, frame) => {
      const window = runtimes.get(sender.id)?.window;
      return Boolean(
        window && !window.isDestroyed() && isMainFrame(frame, window.webContents.mainFrame),
      );
    },
    handlers: {
      'browser:get-state': (_input, sender) => snapshot(runtimeOf(sender)),
      'tabs:open': (address, sender) => {
        runtimeOf(sender).tabs.open(address);
      },
      'tabs:activate': (tabId, sender) => {
        runtimeOf(sender).tabs.activate(tabId);
      },
      'tabs:close': (tabId, sender) => {
        runtimeOf(sender).tabs.close(tabId);
      },
      'tabs:move': ({ tabId, toIndex }, sender) => {
        runtimeOf(sender).tabs.move(tabId, toIndex);
      },
      'tabs:navigate': (address, sender) => runtimeOf(sender).tabs.navigate(address),
      'tabs:back': (_input, sender) => {
        runtimeOf(sender).tabs.goBack();
      },
      'tabs:forward': (_input, sender) => {
        runtimeOf(sender).tabs.goForward();
      },
      'tabs:reload': (_input, sender) => {
        runtimeOf(sender).tabs.reload();
      },
      'tabs:stop': (_input, sender) => {
        runtimeOf(sender).tabs.stop();
      },
      'tabs:reset-zoom': (_input, sender) => {
        runtimeOf(sender).tabs.zoomActive(0);
      },
      'tabs:continue-insecure': (_input, sender) => {
        runtimeOf(sender).tabs.continueInsecure();
      },
      'tabs:find': ({ text, forward }, sender) => {
        runtimeOf(sender).tabs.findInPage(text, forward);
      },
      'tabs:stop-find': (_input, sender) => {
        runtimeOf(sender).tabs.stopFindInPage();
      },
      'tabs:open-blocked-popup': (index, sender) => {
        runtimeOf(sender).tabs.openBlockedPopup(index);
      },
      'ui:set-overlay': async (open, sender) => ({
        snapshot: await runtimeOf(sender).tabs.setOverlay(open),
      }),
      'window:open-private': () => {
        openBrowserWindow('private');
      },
      'window:open-tor': () => {
        openBrowserWindow('private', undefined, { tor: true });
      },
      'tor:retry': () => torService.retry(),
      'protocols:answer': ({ promptId, open }, sender) => {
        runtimeOf(sender).tabs.answerExternalProtocol(promptId, open);
      },
      'permissions:answer': ({ promptId, answer }, sender) => {
        // Uma janela só responde ao pedido que ela mesma está mostrando.
        const shown = permissions.promptFor(runtimeOf(sender).tabs.activeContentsId());
        return shown?.id === promptId ? permissions.answer(promptId, answer) : undefined;
      },
      'permissions:revoke': ({ site, kind }) => revokePermission(settingsDeps(), site, kind),
      'blocker:remove-exception': (site) => removeSiteException(settingsDeps(), site),
      'settings:set-search-engine': (id) => setSearchEngine(settingsDeps(), id),
      'settings:set-resource-profile': (profile) => setResourceProfile(settingsDeps(), profile),
      'settings:set-third-party-cookies': (block) => setThirdPartyCookies(settingsDeps(), block),
      'settings:set-ask-download-location': (ask) => setAskDownloadLocation(settingsDeps(), ask),
      'settings:set-restore-session': (restore) =>
        setRestoreSession(settingsDeps(), restore, sessionSaver),
      'settings:set-auto-update': (enabled) => setAutoUpdate(settingsDeps(), enabled, updates),
      'settings:set-proxy': (proxy) =>
        setProxy(settingsDeps(), proxy, { applyProxy: applyProxyToOpenSessions }),
      'settings:set-secure-dns': (secureDns) =>
        setSecureDns(settingsDeps(), secureDns, { apply: applySecureDns }),
      'downloads:pause': (id, sender) => {
        runtimeOf(sender).downloads.pause(id);
      },
      'downloads:resume': (id, sender) => {
        runtimeOf(sender).downloads.resume(id);
      },
      'downloads:cancel': (id, sender) => {
        runtimeOf(sender).downloads.cancel(id);
      },
      'downloads:show-in-folder': (id, sender) => {
        runtimeOf(sender).downloads.showInFolder(id);
      },
      'downloads:clear': (_input, sender) => {
        runtimeOf(sender).downloads.clearFinished();
      },
      'history:search': (input) => history?.search(input) ?? { entries: [], hasMore: false },
      'history:remove': (id) => {
        history?.remove(id);
      },
      'history:clear': () => {
        history?.clear();
      },
      'data:clear': (input) =>
        clearBrowsingData(input, {
          now: Date.now,
          history,
          forgetClosedTabs: (site) => {
            for (const { tabs, scope } of runtimes.values()) {
              if (scope === 'normal') tabs.forgetClosedTabs(site);
            }
          },
          browsingData: normalBrowsingData,
          permissions,
        }),
      'suggestions:query': (text) => suggestAddresses(text, { history, bookmarks }),
      'filters:get-custom': () => customFilters.get(),
      'filters:set-rules': (text) => customFilters.setRules(text),
      'filters:add-list': (url) => customFilters.addList(url),
      'filters:remove-list': (url) => customFilters.removeList(url),
      'tasks:list': (_input, sender) => taskList(runtimeOf(sender)),
      'tasks:suspend': async ({ windowId, tabId }) => {
        await runtimes.get(windowId)?.tabs.suspendTab(tabId);
      },
      'tasks:close': ({ windowId, tabId }) => {
        runtimes.get(windowId)?.tabs.close(tabId);
      },
      'app:about': async () => ({
        version: app.getVersion(),
        notices: await readFile(join(__dirname, 'third-party-notices.txt'), 'utf8'),
      }),
      'bookmarks:list': () => bookmarks?.list() ?? [],
      'bookmarks:toggle': (_input, sender) => {
        toggleActiveBookmark(runtimeOf(sender));
      },
      'bookmarks:create-folder': ({ parentId, title }) => {
        bookmarks?.createFolder(parentId, title || 'Nova pasta');
      },
      'bookmarks:rename': ({ id, title }) => {
        bookmarks?.rename(id, title);
      },
      'bookmarks:move': ({ id, parentId }) => {
        bookmarks?.move(id, parentId);
      },
      'bookmarks:remove': (id) => {
        bookmarks?.remove(id);
        publishState();
      },
      'bookmarks:import': async (_input, sender) => {
        if (!bookmarks) return { imported: null };
        const result = await importBookmarksFile(runtimeOf(sender).window, bookmarks, 'Importados');
        if (result.imported) publishState();
        return result;
      },
      'bookmarks:sources': () =>
        findBookmarkSources(process.platform, importHome()).map(({ id }) => ({
          id,
          name: BOOKMARK_SOURCES[id],
        })),
      'bookmarks:import-from': (id) => {
        if (!bookmarks) return { imported: null };
        const source = findBookmarkSources(process.platform, importHome()).find(
          (candidate) => candidate.id === id,
        );
        if (!source) {
          throw new GloveFailure('INVALID_INPUT', 'Esse navegador não foi encontrado.');
        }
        const parsed = readBrowserBookmarks(source.location);
        if (!parsed.ok) {
          throw new GloveFailure(
            'INVALID_INPUT',
            'Esse navegador tem favoritos demais para importar.',
          );
        }
        if (parsed.count === 0) return { imported: 0 };
        const imported = bookmarks.importTree(
          `Importados do ${BOOKMARK_SOURCES[id]}`,
          parsed.items,
        );
        publishState();
        return { imported };
      },
      'bookmarks:export': (_input, sender) =>
        bookmarks
          ? exportBookmarksFile(runtimeOf(sender).window, bookmarks, 'favoritos-glove.html')
          : { exported: false },
      'blocker:toggle': (_input, sender) => {
        const { tabs } = runtimeOf(sender);
        return toggleProtection({
          ...preferencesStore,
          blocker,
          reloadActiveTab: () => {
            tabs.reload();
          },
        });
      },
      'blocker:set-filter-updates': (enabled) =>
        setFilterUpdates({ ...preferencesStore, blocker, now: Date.now }, enabled),
      'blocker:toggle-site': (_input, sender) => {
        const { tabs, scope } = runtimeOf(sender);
        return toggleSiteProtection({
          ...preferencesStore,
          blocker,
          scope,
          activeSite: () => tabs.activeSite(),
          reloadActiveTab: () => {
            tabs.reload();
          },
        });
      },
    },
  });
}

async function start(): Promise<void> {
  // As preferências vêm antes de `whenReady`: algumas viram opções do Chromium (ADR-0011).
  preferences = await preferencesRepository.load();
  thirdPartyCookiesBlockedNow = preferences.blockThirdPartyCookies;
  hardenApp(app, { blockThirdPartyCookies: thirdPartyCookiesBlockedNow, menu: Menu });
  await app.whenReady();
  // Antes da primeira janela: nenhum nome pode ser resolvido fora da escolha do usuário.
  // No DNS do sistema não há nada a configurar: é o que o Electron já faz.
  if (preferences.secureDns.mode !== 'system') applySecureDns(preferences.secureDns);
  // A sessão padrão é a da UI; endurecê-la evita, por exemplo, o download de dicionários.
  hardenSession(session.defaultSession, { appNames: [app.getName()] });
  serveUi(session.defaultSession, join(__dirname, '../renderer'));
  history = new SqliteHistoryRepository({
    path: join(app.getPath('userData'), 'history.sqlite'),
    logger,
    now: Date.now,
  });
  bookmarks = new SqliteBookmarkRepository({
    path: join(app.getPath('userData'), 'bookmarks.sqlite'),
    logger,
    now: Date.now,
  });
  registerIpc();
  // Antes do motor carregar: as regras ficam guardadas e entram quando ele chega.
  customFilters.load();
  blocker.start({
    enabled: preferences.adblockEnabled,
    exceptions: preferences.protectionExceptions,
    filterUpdatesEnabled: preferences.filterUpdatesEnabled,
  });
  permissions.start(preferences.sitePermissions);
  scheduleFilterUpdates();
  const saved = preferences.restoreSession ? sessionRepository.load() : [];
  if (saved.length === 0) openBrowserWindow('normal');
  for (const window of saved) openBrowserWindow('normal', window);
  updates.start();
}

// Sair com várias janelas normais (Cmd+Q, Ctrl+Q): grava todas antes de elas fecharem.
app.on('before-quit', () => {
  sessionSaver.freeze();
});

// Fecha o arquivo do histórico para o SQLite juntar o diário (WAL) ao arquivo principal.
app.on('will-quit', () => {
  history?.close();
  history = null;
  bookmarks?.close();
  bookmarks = null;
});

// Fechar a última janela encerra o processo: nada fica residente (RF-RES-06).
app.on('window-all-closed', () => {
  app.quit();
});

start().catch((error: unknown) => {
  logger.error('Glove: erro de inicialização.', error);
  app.quit();
});
