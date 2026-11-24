import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, ipcMain, Menu, session, shell, webContents, type Session } from 'electron';
import type { BrowserState } from '../contracts/browser-state';
import type { TaskList } from '../contracts/tasks';
import type { SecureDnsSettings } from '../contracts/secure-dns';
import { buildTaskList } from './domain/resources/task-list';
import { EventChannel } from '../contracts/channels';
import { BlockerService } from './application/blocker-service';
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
import { hardenSession } from './infrastructure/electron/session-hardening';
import { defaultProxyConfig } from './infrastructure/electron/session-proxy';
import { freeLocalPort, torProcessLauncher } from './infrastructure/tor/tor-process';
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
import { clearBrowsingData } from './application/clear-browsing-data';
import { electronBrowsingData, MAX_CLEAR_ORIGINS } from './infrastructure/electron/browsing-data';
import { siteOf } from './domain/blocker/site';
import { suggestAddresses } from './application/address-suggestions';
import { nodeOneShotTimer, SuspensionScheduler } from './application/suspension-scheduler';
import { isMainFrame, registerIpcRouter, type IpcSender } from './ipc/router';
import { bookmarkHandlers, toggleActiveBookmark } from './composition/bookmark-handlers';
import { BROWSING_PARTITION, BrowsingSessions } from './composition/browsing-sessions';
import { showInUi, type BrowserRuntime } from './composition/runtime';
import { importHome, testSuspendAfterMs, torCommand } from './composition/test-switches';
import { windowHandlers } from './composition/window-handlers';

/**
 * Composition root: cria os adaptadores, injeta nos casos de uso e liga o ciclo de vida do app.
 * Regras ficam em `domain`/`application`; aqui só há montagem.
 */

// Antes de `whenReady`: o Electron só aceita esquemas privilegiados nesse momento.
registerUiScheme();
const MAX_TABS = 30;
/** Junta as mudanças de abas antes de gravar a sessão: poucas gravações, quase nada perdido. */
const SESSION_SAVE_DELAY_MS = 2_000;
/** Atualizações: um minuto depois de abrir e, daí, uma vez por dia (D-10). */
const UPDATE_FIRST_CHECK_DELAY_MS = 60_000;
const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Janelas abertas, pela id do WebContents da UI de cada uma (o remetente dos pedidos IPC). */
const runtimes = new Map<number, BrowserRuntime>();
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

function handleKeyInput(runtime: BrowserRuntime, input: KeyInput): boolean {
  const command = commandForKey(input);
  if (!command) return false;
  executeBrowserCommand(command, {
    tabs: runtime.tabs,
    focusAddressBar: () => {
      showInUi(runtime, EventChannel.focusAddress);
    },
    openPrivateWindow: () => {
      openBrowserWindow('private');
    },
    openFindBar: () => {
      showInUi(runtime, EventChannel.openFind);
    },
    openHistory: () => {
      showInUi(runtime, EventChannel.openHistory);
    },
    toggleBookmark: () => {
      toggleActiveBookmark(runtime.tabs, { bookmarks, publish: publishState });
    },
    openBookmarks: () => {
      showInUi(runtime, EventChannel.openBookmarks);
    },
    openTaskManager: () => {
      showInUi(runtime, EventChannel.openTaskManager);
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
 * DNS sobre HTTPS (FEAT-040). Vale para o processo inteiro, na hora. Janelas com proxy ou Tor
 * não resolvem nomes localmente: o proxy resolve, então o DoH não entra nelas.
 */
function applySecureDns(settings: SecureDnsSettings): void {
  app.configureHostResolver(hostResolverOptions(settings));
}

/** Esquece o que as janelas privadas deixaram, quando a última delas fecha (RF-PRV-02). */
function discardPrivateSession(target: Session): void {
  browsingSessions.discardPrivate(target);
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
  const { partition, target, downloads } = browsingSessions.prepare(scope, tor);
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
      await browsingSessions.proxyReady(target);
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

const browsingSessions = new BrowsingSessions({
  appName: app.getName(),
  contentBlocker,
  permissions,
  torService,
  proxyRules: (scope) => proxyRulesFor(preferences.proxy, scope),
  fallbackProxy: () => defaultProxyConfig(app.commandLine),
  logger,
  downloads: {
    publish: publishState,
    askWhereToSave: () => preferences.askDownloadLocation,
    downloadsDirectory: () => app.getPath('downloads'),
    onDownloadFromPage: (contentsId) => {
      for (const { tabs } of runtimes.values()) tabs.downloadStarted(contentsId);
    },
  },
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
      ...windowHandlers(runtimeOf),
      ...bookmarkHandlers({ bookmarks: () => bookmarks, runtimeOf, publishState, importHome }),
      'window:open-private': () => {
        openBrowserWindow('private');
      },
      'window:open-tor': () => {
        openBrowserWindow('private', undefined, { tor: true });
      },
      'tor:retry': () => torService.retry(),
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
        setProxy(settingsDeps(), proxy, {
          applyProxy: () => browsingSessions.reapplyProxy(),
        }),
      'settings:set-secure-dns': (secureDns) =>
        setSecureDns(settingsDeps(), secureDns, { apply: applySecureDns }),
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
