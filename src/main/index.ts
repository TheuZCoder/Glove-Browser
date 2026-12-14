import { join } from 'node:path';
import { app, ipcMain, Menu, nativeTheme, session } from 'electron';
import type { BrowserState } from '../contracts/browser-state';
import { EventChannel } from '../contracts/channels';
import { PermissionService } from './application/permission-service';
import type { ProtectionScope } from './application/ports';
import { savePreferences, type PreferencesStore } from './application/save-preferences';
import type { SettingsDependencies } from './application/settings-commands';
import { StatePublisher, type PublishUrgency } from './application/state-publisher';
import { applySecureDns } from './infrastructure/electron/secure-dns';
import { DEFAULT_PREFERENCES, type Preferences } from './domain/preferences';
import type { KeyInput } from './domain/shortcuts';
import { consoleLogger as logger } from './infrastructure/console-logger';
import { disableAdApis } from './infrastructure/electron/ad-apis';
import { hardenApp } from './infrastructure/electron/app-hardening';
import { createMainWindow } from './infrastructure/electron/main-window';
import { createAppearance } from './composition/appearance';
import { hardenSession } from './infrastructure/electron/session-hardening';
import { ElectronTabSurface } from './infrastructure/electron/tab-surface';
import { JsonPreferencesRepository } from './infrastructure/storage/json-preferences-repository';
import type { SqliteHistoryRepository } from './infrastructure/storage/sqlite-history-repository';
import type { SqliteBookmarkRepository } from './infrastructure/storage/sqlite-bookmark-repository';
import { registerUiScheme, serveUi } from './infrastructure/electron/ui-protocol';
import type { SavedWindow } from './domain/session/saved-session';
import { createSiteData } from './composition/site-data';
import { openStorage } from './composition/storage';
import { createSync } from './composition/sync';
import { appHandlers } from './composition/app-handlers';
import { registerIpcRouter } from './ipc/router';
import { createBookmarksBar } from './composition/bookmarks-bar';
import { bookmarkHandlers, toggleActiveBookmark } from './composition/bookmark-handlers';
import { createBrowsingSessions } from './composition/browsing-sessions';
import { isTrustedUiSender, type BrowserRuntime, type WindowOptions } from './composition/runtime';
import { runtimeLookup } from './composition/runtime-lookup';
import { browserSnapshot } from './composition/browser-snapshot';
import { handleKeyInput } from './composition/key-input';
import { createTabManager, type TabManagerSources } from './composition/tab-manager-factory';
import { menuHandlers, pageMenuOf, type PageMenuSources } from './composition/page-menu';
import { watchWindow } from './composition/window-lifecycle';
import { importHome } from './composition/test-switches';
import { createTorService } from './composition/tor';
import { watchExit } from './composition/exit-cleanup';
import { windowHandlers } from './composition/window-handlers';
import { settingsHandlers } from './composition/settings-handlers';
import { dataHandlers } from './composition/data-handlers';
import { protectionHandlers } from './composition/protection-handlers';
import { taskHandlers } from './composition/task-handlers';
import { createBlocking } from './composition/blocking';
import { createResourceGuards } from './composition/resource-guards';
import { createInsights } from './composition/insights';
import { createUpdates } from './composition/updates';
import { createSessionSaving } from './composition/session-saving';
import { createSavedTabs } from './composition/saved-tabs';
import { createPrivateMemory } from './composition/private-memory';
import { createVault } from './composition/vault';
import { createPresenting } from './composition/presenting';
import { createExternalLinks } from './composition/external-links';
import { createPageGuards } from './composition/page-guards';
import { preferencesSiteZoom } from './composition/site-zoom-store';
import {
  connectionHandlers,
  createConnectionMonitor,
  observeBrowserSessions,
} from './composition/connections';

/**
 * Composition root: cria os adaptadores, injeta nos casos de uso e liga o ciclo de vida do app.
 * Regras ficam em `domain`/`application`; aqui só há montagem.
 */

// Antes de `whenReady`: o Electron só aceita esquemas privilegiados nesse momento.
registerUiScheme();

/** Janelas abertas, pela id do WebContents da UI de cada uma (o remetente dos pedidos IPC). */
const runtimes = new Map<number, BrowserRuntime>();
let preferences: Preferences = DEFAULT_PREFERENCES;
/**
 * As preferências lidas ao abrir. As que viram opção do Chromium (cookies de terceiros,
 * ADR-0011; modo escuro forçado, FEAT-065) só mudam ao reiniciar, então valem estas.
 */
let startupPreferences: Preferences = DEFAULT_PREFERENCES;

const appearance = createAppearance({ theme: nativeTheme, runtimes: () => runtimes.values() });

/** Pedidos do próprio navegador (FEAT-051): o observador entra antes de qualquer `fetch`. */
const connections = createConnectionMonitor(() => preferences);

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

const { repository: sessionRepository, saver: sessionSaver } = createSessionSaving({
  userData: app.getPath('userData'),
  runtimes: () => runtimes.values(),
  enabled: () => preferences.restoreSession,
  logger,
});

/** O processo tor das janelas Tor: só existe enquanto uma delas está aberta (FEAT-035). */
const torService = createTorService({ connections, publish: publishState, logger });

const updates = createUpdates({
  enabled: () => preferences.autoUpdate,
  postponed: () => resources.gameMode.isOn(),
  publish: publishState,
  logger,
});

/** O estado do bloqueador é comum a todas as janelas; todas precisam ser avisadas. */
function publishState(urgency?: Parameters<StatePublisher<BrowserState>['schedule']>[0]): void {
  for (const { publisher } of runtimes.values()) publisher.schedule(urgency);
}

/** Modo tela compartilhada (FEAT-061): só na memória, em todas as janelas. */
const presenting = createPresenting(publishState);

/** "Quem te segue" (FEAT-056) e o diário de permissões (FEAT-062): abrem em `start`. */
const insights = createInsights({ runtimes: () => runtimes.values(), logger });

const { contentBlocker, blocker, customFilters, dangerousSites, scheduleFilterUpdates } =
  createBlocking({
    logger,
    publishState,
    filterUpdatesEnabled: () => preferences.filterUpdatesEnabled,
    postponeChecks: () => resources.gameMode.isOn(),
    recordBlocked: (contentsId, category, site) =>
      [...runtimes.values()].some(({ tabs }) => tabs.recordBlocked(contentsId, category, site)),
    sighted: insights.trackers.sighted,
    beforeCustomListDownload: (url) => {
      connections.expectCustomList(url);
    },
  });

/** HTTP aceito por site (FEAT-011) e exceções das janelas privadas: somem com elas. */
const privateMemory = createPrivateMemory({
  runtimes: () => runtimes.values(),
  blocker,
  discardSession: (target) => {
    browsingSessions.discardPrivate(target);
  },
});

/** Janela privada; com `tor`, saindo pela rede Tor (FEAT-004, FEAT-035). */
function openPrivate({ tor }: { tor: boolean }): void {
  openBrowserWindow('private', undefined, { tor });
}

const runtimeOf = runtimeLookup(runtimes);

function onKeyInput(runtime: BrowserRuntime, input: KeyInput): boolean {
  return handleKeyInput(runtime, input, {
    openWindow: openBrowserWindow,
    toggleBookmark: ({ tabs }) => {
      toggleActiveBookmark(tabs, { bookmarks, publish: publishState });
    },
    togglePresenting: presenting.toggle,
    toggleGameMode: resources.gameMode.toggle,
    saveTabs: savedTabs.saveAndShow,
    reopenClosedWindow: normalWindows.reopenFrom,
    toggleBookmarksBar: bookmarksBar.toggle,
  });
}

function snapshot(runtime: BrowserRuntime): BrowserState {
  return browserSnapshot(runtime, {
    blocker,
    permissions,
    torService,
    updates,
    preferences: () => preferences,
    startupPreferences: () => startupPreferences,
    presenting: presenting.isOn,
    gameMode: resources.gameMode.isOn,
    batterySaving: resources.batterySaving,
    bookmarksRevision: () => bookmarks?.revision ?? 0,
  });
}

const menuSources: PageMenuSources = {
  preferences: () => preferences,
  openWindow: openBrowserWindow,
  runtimes: () => runtimes.values(),
  logger,
  customFilters,
};

function openBrowserWindow(
  scope: ProtectionScope,
  restore?: SavedWindow,
  { tor = false, address, quarantined = false }: WindowOptions = {},
): void {
  const window = createMainWindow({
    preloadPath: join(__dirname, '../preload/index.js'),
    backgroundColor: appearance.backgroundFor(scope),
  });
  const { partition, target, downloads } = browsingSessions.prepare(scope, tor);
  const surface = new ElectronTabSurface({
    window,
    partition,
    onKeyInput: (input) => onKeyInput(runtime, input),
    onContextMenu: pageMenuOf(() => runtime, menuSources),
    bookmarksBar: () => preferences.bookmarksBar,
  });
  const onChange = (urgency?: PublishUrgency) => {
    publisher.schedule(urgency);
    if (scope === 'normal') sessionSaver.schedule();
    resources.reschedule();
    vault.syncWindow(runtime);
  };
  const tabs = createTabManager(surface, { scope, tor, target }, onChange, tabManagerSources);
  const publisher = new StatePublisher(
    () => snapshot(runtime),
    (state) => {
      if (!window.isDestroyed() && !window.webContents.isDestroyed()) {
        window.webContents.send(EventChannel.stateChanged, state);
      }
    },
  );
  const runtime: BrowserRuntime = { window, tabs, publisher, scope, downloads, tor, surface };
  runtimes.set(window.webContents.id, runtime);
  watchWindow(runtime, target, {
    runtimes,
    handleKeyInput: onKeyInput,
    sessionSaver,
    tabSuspension: resources.tabSuspension,
    torService,
    discardPrivateSession: privateMemory.discardPrivateSession,
    rememberClosed: normalWindows.remember,
  });
  if (scope === 'normal') sessionSaver.resume();
  if (restore) tabs.restore(restore);
  else tabs.open(address, quarantined);
}

/** Links de outros aplicativos, em quarentena se o usuário quiser (FEAT-058). */
const externalLinks = createExternalLinks(app, {
  runtimes: () => runtimes.values(),
  quarantine: () => preferences.quarantineExternalLinks,
  openWindow: (scope, address, quarantined) => {
    openBrowserWindow(scope, undefined, { address, quarantined });
  },
  runtimeOf,
});

const preferencesStore: PreferencesStore = {
  preferences: preferencesRepository,
  current: () => preferences,
  remember: (next) => (preferences = next),
  logger,
};

// Escudo de formulário (FEAT-055), fingerprinting (FEAT-057) e incorporados (FEAT-121).
const pageGuards = createPageGuards({
  runtimes: () => [...runtimes.values()],
  blocker,
  contentBlocker,
  store: preferencesStore,
  publish: publishState,
});

/** Cookies, dados e cache das janelas normais (FEAT-023), e a faxina dos esquecidos (FEAT-108). */
const siteData = createSiteData({
  history: () => history,
  bookmarks: () => bookmarks,
  runtimes: () => runtimes.values(),
  preferences: () => preferences,
  permissions: () => permissions,
  logger,
});

/** Zoom por site das janelas normais, guardado nas preferências (FEAT-022). */
const normalSiteZoom = preferencesSiteZoom(preferencesStore);

const permissions = new PermissionService({
  save: (sitePermissions) => savePreferences(preferencesStore, { sitePermissions }),
  onChange: publishState,
  onUseStarted: insights.permissionDiary.started,
  onUsesEnded: insights.permissionDiary.ended,
});

/** Modo cofre por site (FEAT-060). */
const vault = createVault({
  sessions: () => browsingSessions.sessions(),
  runtimes: () => runtimes.values(),
  store: preferencesStore,
  publish: publishState,
  runtimeOf,
});
/** Abas guardadas (FEAT-120) e janelas normais fechadas, para Ctrl+Shift+T (FEAT-148). */
const { isVault } = vault.tabSources;
const savedTabs = createSavedTabs({ runtimeOf, isVault, logger, openWindow: openBrowserWindow });
const { normalWindows } = savedTabs;

/** Suspensão de abas, orçamento de CPU e dieta de página, pelo perfil de recursos. */
const resources = createResourceGuards({
  runtimes: () => runtimes.values(),
  sessions: () => browsingSessions.sessions(),
  preferences: () => preferences,
  store: preferencesStore,
  publish: publishState,
  runtimeOf,
  inCall: (contentsId) => permissions.mediaCaptureOf(contentsId).length > 0,
  logger,
});

const browsingSessions = createBrowsingSessions({
  contentBlocker,
  permissions,
  torService,
  preferences: () => preferences,
  tabManagers: () => [...runtimes.values()].map(({ tabs }) => tabs),
  publish: publishState,
  onPrepared: [resources, vault, dangerousSites, pageGuards].map((part) => part.sessionPrepared),
  logger,
});

const tabManagerSources: TabManagerSources = {
  logger,
  blocker,
  browsingSessions,
  torService,
  permissions,
  preferences: () => preferences,
  // A lista privada é trocada quando a última janela privada fecha.
  httpExceptions: privateMemory.httpExceptions,
  history: () => history,
  bookmarks: () => bookmarks,
  normalSiteZoom,
  pageStatusOf: resources.pageStatusOf,
  recordSiteVisit: siteData.recordVisit,
  dangerousSites: dangerousSites.service,
  ...vault.tabSources,
};

const sync = createSync({
  store: preferencesStore,
  customFilters,
  bookmarks: () => bookmarks,
  runtimeOf,
  publishState,
  logger,
});

const settingsDeps = (): SettingsDependencies => ({
  ...preferencesStore,
  blocker,
  permissions,
  publish: () => {
    publishState();
    // O perfil de recursos muda o prazo da suspensão, o orçamento de CPU e a dieta.
    resources.reschedule();
  },
});

/** Barra de favoritos (FEAT-162). */
const bookmarksBar = createBookmarksBar(runtimes, settingsDeps, () => bookmarks);

function registerIpc(): void {
  registerIpcRouter({
    registrar: ipcMain,
    logger,
    isTrustedSender: isTrustedUiSender(runtimes),
    handlers: {
      'browser:get-state': (_input, sender) => snapshot(runtimeOf(sender)),
      ...windowHandlers(runtimeOf, openPrivate),
      ...bookmarkHandlers({ bookmarks: () => bookmarks, runtimeOf, publishState, importHome }),
      ...sync.handlers(),
      ...bookmarksBar.handlers(),
      ...settingsHandlers({
        settings: settingsDeps,
        session: sessionSaver,
        updates,
        sessions: browsingSessions,
        applySecureDns,
        applyAppearance: appearance.apply,
      }),
      ...insights.handlers(),
      ...pageGuards.handlers(),
      ...externalLinks.handlers(),
      ...dataHandlers({
        history: () => history,
        insights: [...insights.clearable, siteData.clearable],
        bookmarks: () => bookmarks,
        runtimes: () => runtimes.values(),
        browsingData: siteData.browsingData,
        permissions,
        presenting: presenting.isOn,
        searchShortcuts: () => preferences.searchShortcuts,
        forgetClosedWindows: normalWindows.forget,
      }),
      ...protectionHandlers({ store: preferencesStore, blocker, customFilters, runtimeOf }),
      ...taskHandlers({ runtimes, runtimeOf }),
      ...savedTabs.handlers(),
      ...menuHandlers(runtimeOf, menuSources),
      ...connectionHandlers(connections),
      ...resources.handlers(),
      ...vault.handlers(),
      ...siteData.handlers(),
      ...presenting.handlers(),
      ...appHandlers({ noticesDir: __dirname, torService, openPrivate, permissions, runtimeOf }),
    },
  });
}

async function start(): Promise<void> {
  // As preferências vêm antes de `whenReady`: algumas viram opções do Chromium (ADR-0011).
  preferences = await preferencesRepository.load();
  pageGuards.applyLearned();
  resources.reschedule();
  startupPreferences = preferences;
  hardenApp(app, { ...preferences, menu: Menu });
  await app.whenReady();
  resources.startSystemWatch();
  appearance.apply(preferences.appearance);
  // Antes da primeira janela: nenhum nome pode ser resolvido fora da escolha do usuário.
  // No DNS do sistema não há nada a configurar: é o que o Electron já faz.
  if (preferences.secureDns.mode !== 'system') applySecureDns(preferences.secureDns);
  // A sessão padrão é a da UI; endurecê-la evita, por exemplo, o download de dicionários.
  hardenSession(session.defaultSession, { appNames: [app.getName()] });
  observeBrowserSessions(connections, app.getName());
  serveUi(session.defaultSession, join(__dirname, '../renderer'));
  ({ history, bookmarks } = openStorage(app.getPath('userData'), logger));
  insights.open(app.getPath('userData'));
  siteData.start(app.getPath('userData'));
  sync.start(app.getPath('userData'));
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
  // As abas paradas há dias vão para "Abas guardadas" em vez de voltar à barra (FEAT-135).
  const saved = savedTabs.sessionToRestore(preferences, sessionRepository);
  // Aberto por um link de fora: só a janela dele, sem uma normal vazia ao lado.
  if (saved.length === 0 && !externalLinks.opensWindow(process.argv)) openBrowserWindow('normal');
  for (const window of saved) openBrowserWindow('normal', window);
  externalLinks.ready(process.argv);
  updates.start();
}

// Sair com várias janelas normais (Cmd+Q, Ctrl+Q): grava todas antes de elas fecharem.
app.on('before-quit', () => {
  sessionSaver.freeze();
});

// Limpar ao sair (FEAT-046), e depois fecha o histórico para o SQLite juntar o diário (WAL).
watchExit(app, {
  settings: () => preferences.clearOnExit,
  cleaner: siteData.browsingData,
  closeStorage: () => {
    for (const storage of [history, insights, siteData, savedTabs, bookmarks]) storage?.close();
    [history, bookmarks] = [null, null];
  },
  logger,
});

// Fechar a última janela encerra o processo: nada fica residente (RF-RES-06).
app.on('window-all-closed', () => {
  app.quit();
});

// FEAT-113: antes de qualquer `await`, senão o Chromium ignora a opção (ver `ad-apis.ts`).
disableAdApis(app.commandLine);

// Uma instância por perfil: abrir o Glove de novo, ou um link de outro app, cai nesta.
if (app.requestSingleInstanceLock()) {
  start().catch((error: unknown) => {
    logger.error('Glove: erro de inicialização.', error);
    app.quit();
  });
} else app.quit();
