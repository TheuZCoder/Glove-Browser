import { join } from 'node:path';
import { app, ipcMain, session, type BrowserWindow } from 'electron';
import type { BrowserState } from '../contracts/browser-state';
import { EventChannel } from '../contracts/channels';
import { BlockerService } from './application/blocker-service';
import { executeBrowserCommand } from './application/browser-commands';
import { recordBlockedRequest } from './application/record-blocked-request';
import type { PreferencesStore } from './application/save-preferences';
import { setFilterUpdates } from './application/set-filter-updates';
import { StatePublisher } from './application/state-publisher';
import { TabManager } from './application/tab-manager';
import { toggleProtection } from './application/toggle-protection';
import { toggleSiteProtection } from './application/toggle-site-protection';
import { FILTER_UPDATE_CHECK_MS } from './domain/blocker/filter-updates';
import { DEFAULT_PREFERENCES, type Preferences } from './domain/preferences';
import { commandForKey, type KeyInput } from './domain/shortcuts';
import { GhosteryBlocker } from './infrastructure/blocker/ghostery-blocker';
import { consoleLogger as logger } from './infrastructure/console-logger';
import { hardenApp } from './infrastructure/electron/app-hardening';
import { createMainWindow } from './infrastructure/electron/main-window';
import { hardenSession } from './infrastructure/electron/session-hardening';
import { ElectronTabSurface } from './infrastructure/electron/tab-surface';
import { JsonPreferencesRepository } from './infrastructure/storage/json-preferences-repository';
import { registerIpcRouter } from './ipc/router';

/**
 * Composition root: cria os adaptadores, injeta nos casos de uso e liga o ciclo de vida do app.
 * Regras ficam em `domain`/`application`; aqui só há montagem.
 */

const BROWSING_PARTITION = 'persist:glove-browsing';
const MAX_TABS = 30;

type BrowserRuntime = {
  window: BrowserWindow;
  tabs: TabManager;
  publisher: StatePublisher<BrowserState>;
};

let runtime: BrowserRuntime | null = null;
let preferences: Preferences = DEFAULT_PREFERENCES;

const preferencesRepository = new JsonPreferencesRepository(
  join(app.getPath('userData'), 'preferences.json'),
  logger,
);

function publishState(): void {
  runtime?.publisher.schedule();
}

/** Só pode ser chamado depois de `app.whenReady()`: o Electron não cria sessões antes disso. */
function browsingSession(): Electron.Session {
  return session.fromPartition(BROWSING_PARTITION);
}

const contentBlocker = new GhosteryBlocker({
  session: browsingSession,
  engineCachePath: join(app.getPath('userData'), 'adblock-engine.bin'),
  trackerEngineCachePath: join(app.getPath('userData'), 'tracker-engine.bin'),
  bundledDirectory: app.isPackaged
    ? join(process.resourcesPath, 'filters')
    : join(app.getAppPath(), 'resources', 'filters'),
  logger,
});
const blocker = new BlockerService(contentBlocker, logger, publishState);
contentBlocker.onRequestBlocked((event) => {
  recordBlockedRequest(event, {
    blocker,
    tabs: runtime?.tabs ?? null,
    publish: (urgency) => runtime?.publisher.schedule(urgency),
  });
});

function requireRuntime(): BrowserRuntime {
  if (!runtime) throw new Error('A janela do navegador não está aberta.');
  return runtime;
}

function focusAddressBar(): void {
  const window = runtime?.window;
  if (!window || window.isDestroyed()) return;
  window.webContents.focus();
  window.webContents.send(EventChannel.focusAddress);
}

function handleKeyInput(input: KeyInput): boolean {
  const command = commandForKey(input);
  if (!command || !runtime) return false;
  executeBrowserCommand(command, { tabs: runtime.tabs, focusAddressBar });
  return true;
}

function snapshot(tabs: TabManager): BrowserState {
  return { tabs: tabs.snapshot(), activeTabId: tabs.activeId, blocker: blocker.snapshot() };
}

function openBrowserWindow(): void {
  const window = createMainWindow({
    preloadPath: join(__dirname, '../preload/index.js'),
    devServerUrl: process.env.ELECTRON_RENDERER_URL,
    rendererFile: join(__dirname, '../renderer/index.html'),
  });
  const surface = new ElectronTabSurface({
    window,
    partition: BROWSING_PARTITION,
    onKeyInput: handleKeyInput,
  });
  const tabs = new TabManager({
    surface,
    logger,
    maxTabs: MAX_TABS,
    beforeNavigate: () => blocker.settled(),
    onChange: publishState,
  });
  const publisher = new StatePublisher(
    () => snapshot(tabs),
    (state) => {
      if (!window.isDestroyed() && !window.webContents.isDestroyed()) {
        window.webContents.send(EventChannel.stateChanged, state);
      }
    },
  );
  runtime = { window, tabs, publisher };

  window.webContents.on('before-input-event', (event, input) => {
    if (handleKeyInput(input)) event.preventDefault();
  });
  window.webContents.on('did-finish-load', () => {
    publisher.flush();
  });
  window.on('closed', () => {
    publisher.dispose();
    tabs.destroyAll();
    runtime = null;
  });
  tabs.open();
}

const preferencesStore: PreferencesStore = {
  preferences: preferencesRepository,
  current: () => preferences,
  remember: (next) => (preferences = next),
  logger,
};

function reloadActiveTab(): void {
  runtime?.tabs.reload();
}

/** Confere as listas logo depois da carga e, daí em diante, de hora em hora (FEAT-003). */
function scheduleFilterUpdates(): void {
  const check = () => void blocker.updateFiltersIfDue(Date.now());
  void blocker.settled().then(check);
  setInterval(check, FILTER_UPDATE_CHECK_MS).unref();
}

function registerIpc(): void {
  registerIpcRouter({
    registrar: ipcMain,
    logger,
    isTrustedSender: (sender) => {
      const window = runtime?.window;
      return Boolean(window && !window.isDestroyed() && sender.id === window.webContents.id);
    },
    handlers: {
      'browser:get-state': () => snapshot(requireRuntime().tabs),
      'tabs:open': (address) => {
        requireRuntime().tabs.open(address);
      },
      'tabs:activate': (tabId) => {
        requireRuntime().tabs.activate(tabId);
      },
      'tabs:close': (tabId) => {
        requireRuntime().tabs.close(tabId);
      },
      'tabs:navigate': (address) => requireRuntime().tabs.navigate(address),
      'tabs:back': () => {
        requireRuntime().tabs.goBack();
      },
      'tabs:forward': () => {
        requireRuntime().tabs.goForward();
      },
      'tabs:reload': () => {
        requireRuntime().tabs.reload();
      },
      'tabs:stop': () => {
        requireRuntime().tabs.stop();
      },
      'ui:set-overlay': async (open) => ({
        snapshot: await requireRuntime().tabs.setOverlay(open),
      }),
      'blocker:toggle': () => toggleProtection({ ...preferencesStore, blocker, reloadActiveTab }),
      'blocker:set-filter-updates': (enabled) =>
        setFilterUpdates({ ...preferencesStore, blocker, now: Date.now }, enabled),
      'blocker:toggle-site': () =>
        toggleSiteProtection({
          ...preferencesStore,
          blocker,
          activeSite: () => runtime?.tabs.activeSite() ?? null,
          reloadActiveTab,
        }),
    },
  });
}

async function start(): Promise<void> {
  hardenApp(app);
  await app.whenReady();
  // A sessão padrão é a da UI; endurecê-la evita, por exemplo, o download de dicionários.
  for (const target of [session.defaultSession, browsingSession()]) {
    hardenSession(target, { appNames: [app.getName()] });
  }
  preferences = await preferencesRepository.load();
  registerIpc();
  blocker.start({
    enabled: preferences.adblockEnabled,
    exceptions: preferences.protectionExceptions,
    filterUpdatesEnabled: preferences.filterUpdatesEnabled,
  });
  scheduleFilterUpdates();
  openBrowserWindow();
}

// Fechar a última janela encerra o processo: nada fica residente (RF-RES-06).
app.on('window-all-closed', () => {
  app.quit();
});

start().catch((error: unknown) => {
  logger.error('Glove: erro de inicialização.', error);
  app.quit();
});
