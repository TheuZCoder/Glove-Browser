import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, ipcMain, Menu, nativeTheme, session, type Session } from 'electron';
import type { BrowserState } from '../contracts/browser-state';
import type { SecureDnsSettings } from '../contracts/secure-dns';
import { EventChannel } from '../contracts/channels';
import { PermissionService } from './application/permission-service';
import type { ProtectionScope } from './application/ports';
import { HttpExceptions } from './domain/https-first';
import { savePreferences, type PreferencesStore } from './application/save-preferences';
import type { SettingsDependencies } from './application/settings-commands';
import { StatePublisher } from './application/state-publisher';
import { hostResolverOptions } from './domain/secure-dns';
import { DEFAULT_PREFERENCES, type Preferences } from './domain/preferences';
import type { KeyInput } from './domain/shortcuts';
import { consoleLogger as logger } from './infrastructure/console-logger';
import { hardenApp } from './infrastructure/electron/app-hardening';
import { createMainWindow } from './infrastructure/electron/main-window';
import { createAppearance } from './composition/appearance';
import { hardenSession } from './infrastructure/electron/session-hardening';
import { ElectronTabSurface } from './infrastructure/electron/tab-surface';
import { JsonPreferencesRepository } from './infrastructure/storage/json-preferences-repository';
import { SqliteHistoryRepository } from './infrastructure/storage/sqlite-history-repository';
import { SqliteBookmarkRepository } from './infrastructure/storage/sqlite-bookmark-repository';
import { UI_URL } from './infrastructure/electron/ui-files';
import { registerUiScheme, serveUi } from './infrastructure/electron/ui-protocol';
import type { SavedWindow } from './domain/session/saved-session';
import { electronBrowsingData } from './infrastructure/electron/browsing-data';
import { isMainFrame, registerIpcRouter, type IpcSender } from './ipc/router';
import { bookmarkHandlers, toggleActiveBookmark } from './composition/bookmark-handlers';
import { BROWSING_PARTITION, createBrowsingSessions } from './composition/browsing-sessions';
import type { BrowserRuntime } from './composition/runtime';
import { browserSnapshot } from './composition/browser-snapshot';
import { handleKeyInput } from './composition/key-input';
import { createTabManager, type TabManagerSources } from './composition/tab-manager-factory';
import { watchWindow } from './composition/window-lifecycle';
import { importHome } from './composition/test-switches';
import { createTorService } from './composition/tor';
import { watchExit } from './composition/exit-cleanup';
import { windowHandlers } from './composition/window-handlers';
import { settingsHandlers } from './composition/settings-handlers';
import { dataHandlers, knownOriginsOf } from './composition/data-handlers';
import { protectionHandlers } from './composition/protection-handlers';
import { taskHandlers } from './composition/task-handlers';
import { createBlocking } from './composition/blocking';
import { createResourceGuards } from './composition/resource-guards';
import { createInsights } from './composition/insights';
import { createUpdates } from './composition/updates';
import { createSessionSaving } from './composition/session-saving';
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
const torService = createTorService({
  connections,
  publish: () => {
    publishState();
  },
  logger,
});

const updates = createUpdates({
  enabled: () => preferences.autoUpdate,
  publish: () => {
    publishState();
  },
  logger,
});

/** O estado do bloqueador é comum a todas as janelas; todas precisam ser avisadas. */
function publishState(urgency?: Parameters<StatePublisher<BrowserState>['schedule']>[0]): void {
  for (const { publisher } of runtimes.values()) publisher.schedule(urgency);
}

/** Modo tela compartilhada (FEAT-061): só na memória, em todas as janelas. */
const presenting = createPresenting(() => {
  publishState();
});

/** "Quem te segue" (FEAT-056) e o diário de permissões (FEAT-062): abrem em `start`. */
const insights = createInsights({ runtimes: () => runtimes.values(), logger });

const { contentBlocker, blocker, customFilters, scheduleFilterUpdates } = createBlocking({
  logger,
  publishState,
  filterUpdatesEnabled: () => preferences.filterUpdatesEnabled,
  recordBlocked: (contentsId, category, site) =>
    [...runtimes.values()].some(({ tabs }) => tabs.recordBlocked(contentsId, category, site)),
  sighted: insights.trackers.sighted,
  beforeCustomListDownload: (url) => {
    connections.expectCustomList(url);
  },
});

/** HTTP aceito por site (FEAT-011): só na memória; o das janelas privadas some com elas. */
const httpExceptions = new HttpExceptions();
let privateHttpExceptions = new HttpExceptions();

function runtimeOf(sender: IpcSender): BrowserRuntime {
  const runtime = runtimes.get(sender.id);
  if (!runtime) throw new Error('A janela do navegador não está aberta.');
  return runtime;
}

function onKeyInput(runtime: BrowserRuntime, input: KeyInput): boolean {
  return handleKeyInput(runtime, input, {
    openPrivateWindow: () => {
      openBrowserWindow('private');
    },
    toggleBookmark: ({ tabs }) => {
      toggleActiveBookmark(tabs, { bookmarks, publish: publishState });
    },
    togglePresenting: presenting.toggle,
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
  });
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

type WindowOptions = {
  tor?: boolean;
  address?: string | undefined;
  quarantined?: boolean | undefined;
};

function openBrowserWindow(
  scope: ProtectionScope,
  restore?: SavedWindow,
  { tor = false, address, quarantined = false }: WindowOptions = {},
): void {
  const window = createMainWindow({
    preloadPath: join(__dirname, '../preload/index.js'),
    devServerUrl: process.env.ELECTRON_RENDERER_URL,
    uiUrl: UI_URL,
    backgroundColor: appearance.backgroundFor(scope),
  });
  const { partition, target, downloads } = browsingSessions.prepare(scope, tor);
  const surface = new ElectronTabSurface({
    window,
    partition,
    onKeyInput: (input) => onKeyInput(runtime, input),
  });
  const onChange = () => {
    publisher.schedule();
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
  const runtime: BrowserRuntime = { window, tabs, publisher, scope, downloads, tor };
  runtimes.set(window.webContents.id, runtime);
  watchWindow(runtime, target, {
    runtimes,
    handleKeyInput: onKeyInput,
    sessionSaver,
    tabSuspension,
    torService,
    discardPrivateSession,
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

// Escudo de formulário (FEAT-055) e detector de fingerprinting que aprende (FEAT-057).
const fingerprinting = createPageGuards({
  runtimes: () => [...runtimes.values()],
  blocker,
  contentBlocker,
  store: preferencesStore,
  publish: publishState,
});

/** Cookies, dados e cache das janelas normais, para "Limpar dados de navegação" (FEAT-023). */
const normalBrowsingData = electronBrowsingData({
  // A sessão só existe depois que o app fica pronto.
  session: () => session.fromPartition(BROWSING_PARTITION),
  knownOrigins: (site) => knownOriginsOf(site, history, runtimes.values()),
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

/** Suspensão de abas, orçamento de CPU e dieta de página, pelo perfil de recursos. */
const resources = createResourceGuards({
  runtimes: () => runtimes.values(),
  sessions: () => browsingSessions.sessions(),
  preferences: () => preferences,
  store: preferencesStore,
  publish: publishState,
  runtimeOf,
  logger,
});
const { tabSuspension } = resources;

const browsingSessions = createBrowsingSessions({
  contentBlocker,
  permissions,
  torService,
  preferences: () => preferences,
  downloadStarted: (contentsId) => {
    for (const { tabs } of runtimes.values()) tabs.downloadStarted(contentsId);
  },
  publish: publishState,
  onPrepared: [resources.sessionPrepared, vault.sessionPrepared],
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
  httpExceptions: (scope) => (scope === 'private' ? privateHttpExceptions : httpExceptions),
  history: () => history,
  bookmarks: () => bookmarks,
  normalSiteZoom,
  pageStatusOf: resources.pageStatusOf,
  isVault: vault.isVault,
};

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
      ...windowHandlers(runtimeOf, ({ tor }) => {
        openBrowserWindow('private', undefined, { tor });
      }),
      ...bookmarkHandlers({ bookmarks: () => bookmarks, runtimeOf, publishState, importHome }),
      ...settingsHandlers({
        settings: settingsDeps,
        session: sessionSaver,
        updates,
        reapplyProxy: () => browsingSessions.reapplyProxy(),
        applySecureDns,
        applyAppearance: appearance.apply,
      }),
      ...insights.handlers(),
      ...fingerprinting.handlers(),
      ...externalLinks.handlers(),
      ...dataHandlers({
        history: () => history,
        insights: insights.clearable,
        bookmarks: () => bookmarks,
        runtimes: () => runtimes.values(),
        browsingData: normalBrowsingData,
        permissions,
        presenting: presenting.isOn,
      }),
      ...protectionHandlers({ store: preferencesStore, blocker, customFilters, runtimeOf }),
      ...taskHandlers({ runtimes, runtimeOf }),
      ...connectionHandlers(connections),
      ...resources.handlers(),
      ...vault.handlers(),
      ...presenting.handlers(),
      'tor:retry': () => torService.retry(),
      'permissions:answer': ({ promptId, answer }, sender) => {
        // Uma janela só responde ao pedido que ela mesma está mostrando.
        const shown = permissions.promptFor(runtimeOf(sender).tabs.activeContentsId());
        return shown?.id === promptId ? permissions.answer(promptId, answer) : undefined;
      },
      // Fica aqui: o arquivo de avisos é achado por `__dirname`, que só vale neste arquivo.
      'app:about': async () => ({
        version: app.getVersion(),
        notices: await readFile(join(__dirname, 'third-party-notices.txt'), 'utf8'),
      }),
    },
  });
}

async function start(): Promise<void> {
  // As preferências vêm antes de `whenReady`: algumas viram opções do Chromium (ADR-0011).
  preferences = await preferencesRepository.load();
  fingerprinting.applyLearned();
  resources.reschedule();
  startupPreferences = preferences;
  hardenApp(app, { ...preferences, menu: Menu });
  await app.whenReady();
  appearance.apply(preferences.appearance);
  // Antes da primeira janela: nenhum nome pode ser resolvido fora da escolha do usuário.
  // No DNS do sistema não há nada a configurar: é o que o Electron já faz.
  if (preferences.secureDns.mode !== 'system') applySecureDns(preferences.secureDns);
  // A sessão padrão é a da UI; endurecê-la evita, por exemplo, o download de dicionários.
  hardenSession(session.defaultSession, { appNames: [app.getName()] });
  observeBrowserSessions(connections, app.getName());
  serveUi(session.defaultSession, join(__dirname, '../renderer'));
  history = new SqliteHistoryRepository({
    path: join(app.getPath('userData'), 'history.sqlite'),
    logger,
    now: Date.now,
  });
  insights.open(app.getPath('userData'));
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
  cleaner: normalBrowsingData,
  closeStorage: () => {
    history?.close();
    history = null;
    insights.close();
    bookmarks?.close();
    bookmarks = null;
  },
  logger,
});

// Fechar a última janela encerra o processo: nada fica residente (RF-RES-06).
app.on('window-all-closed', () => {
  app.quit();
});

// Uma instância por perfil: abrir o Glove de novo, ou um link de outro app, cai nesta.
if (app.requestSingleInstanceLock()) {
  start().catch((error: unknown) => {
    logger.error('Glove: erro de inicialização.', error);
    app.quit();
  });
} else app.quit();
