import { app, BrowserWindow, ipcMain, session, WebContentsView, type IpcMainInvokeEvent } from 'electron';
import { ElectronBlocker } from '@ghostery/adblocker-electron';
import fetch from 'cross-fetch';
import { promises as fs } from 'node:fs';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isSafeWebUrl, resolveNavigation } from './navigation';
import type { BrowserState, BlockerState, TabState } from '../src/shared/types';

const CHROME_HEIGHT = 108; // Deve coincidir com as alturas definidas no CSS do renderer.
const PARTITION = 'persist:glove-browsing';
const MAX_TABS = 30;

type Tab = {
  id: number;
  view: WebContentsView;
  title: string;
  url: string;
  isNewTab: boolean;
  isLoading: boolean;
  error: string | null;
};

type Preferences = { adblockEnabled: boolean };
let mainWindow: BrowserWindow | null = null;
let tabs: Tab[] = [];
let activeTabId: number | null = null;
let nextTabId = 1;
let blocker: ElectronBlocker | null = null;
let blockerInitialization: Promise<void> | null = null;
let blockerState: BlockerState = { enabled: true, ready: false, error: null };
let preferences: Preferences = { adblockEnabled: true };

function preferencesPath(): string { return path.join(app.getPath('userData'), 'preferences.json'); }

function loadPreferences(): void {
  try {
    const parsed: unknown = JSON.parse(readFileSync(preferencesPath(), 'utf8'));
    if (parsed && typeof parsed === 'object' && 'adblockEnabled' in parsed &&
      typeof parsed.adblockEnabled === 'boolean') {
      preferences = { adblockEnabled: parsed.adblockEnabled };
    }
  } catch { /* Primeira execucao: usar configuracao padrao. */ }
  blockerState.enabled = preferences.adblockEnabled;
}

function savePreferences(): void {
  writeFileSync(preferencesPath(), JSON.stringify(preferences, null, 2), 'utf8');
}

function activeTab(): Tab | undefined { return tabs.find((tab) => tab.id === activeTabId); }

function state(): BrowserState {
  return {
    tabs: tabs.map((tab): TabState => ({
      id: tab.id,
      title: tab.title,
      url: tab.url,
      isNewTab: tab.isNewTab,
      isLoading: tab.isLoading,
      canGoBack: !tab.isNewTab && tab.view.webContents.navigationHistory.canGoBack(),
      canGoForward: !tab.isNewTab && tab.view.webContents.navigationHistory.canGoForward(),
      error: tab.error
    })),
    activeTabId,
    blocker: { ...blockerState }
  };
}

function broadcast(): void {
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('browser:state', state());
  }
}

function updateViewBounds(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [width, height] = mainWindow.getContentSize();
  for (const tab of tabs) {
    tab.view.setBounds({ x: 0, y: CHROME_HEIGHT, width, height: Math.max(0, height - CHROME_HEIGHT) });
  }
}

function detachCurrentView(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const current = activeTab();
  if (current && !current.isNewTab) mainWindow.contentView.removeChildView(current.view);
}

function activateTab(id: number): void {
  const target = tabs.find((tab) => tab.id === id);
  if (!target || !mainWindow) return;
  if (activeTabId === id) return;
  detachCurrentView();
  activeTabId = id;
  if (!target.isNewTab) mainWindow.contentView.addChildView(target.view);
  updateViewBounds();
  broadcast();
}

function updateTabFromContents(tab: Tab): void {
  if (tab.view.webContents.isDestroyed()) return;
  const url = tab.view.webContents.getURL();
  if (isSafeWebUrl(url)) {
    tab.url = url;
    tab.isNewTab = false;
  }
  broadcast();
}

function registerTabEvents(tab: Tab): void {
  const contents = tab.view.webContents;
  contents.on('page-title-updated', (_event, title) => {
    tab.title = title.trim() || 'Pagina sem titulo';
    broadcast();
  });
  contents.on('did-start-loading', () => {
    tab.isLoading = true;
    tab.error = null;
    broadcast();
  });
  contents.on('did-stop-loading', () => {
    tab.isLoading = false;
    updateTabFromContents(tab);
  });
  contents.on('did-navigate', () => updateTabFromContents(tab));
  contents.on('did-navigate-in-page', () => updateTabFromContents(tab));
  contents.on('did-fail-load', (_event, code, description, validatedURL, isMainFrame) => {
    if (code === -3 || !isMainFrame) return; // -3 = requisicao cancelada, comum em redirects.
    tab.error = `Falha ao carregar ${validatedURL}: ${description}`;
    tab.isLoading = false;
    broadcast();
  });

  // Paginas nao podem criar janelas arbitrarias nem navegar para esquemas privilegiados.
  contents.setWindowOpenHandler(({ url }) => {
    if (isSafeWebUrl(url)) createTab(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, url) => {
    if (!isSafeWebUrl(url)) event.preventDefault();
  });
  contents.on('before-input-event', (_event, input) => onKeyShortcut(_event, input));
}

function createTab(initialUrl?: string): void {
  if (!mainWindow) return;
  if (tabs.length >= MAX_TABS) throw new Error(`Limite de ${MAX_TABS} abas atingido.`);
  const view = new WebContentsView({
    webPreferences: {
      partition: PARTITION,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      javascript: true
    }
  });
  const tab: Tab = {
    id: nextTabId++, view, title: 'Nova guia', url: '', isNewTab: true,
    isLoading: false, error: null
  };
  registerTabEvents(tab);
  tabs.push(tab);
  activateTab(tab.id);
  if (initialUrl) void navigateTo(initialUrl, tab);
  broadcast();
}

function closeTab(id: number): void {
  const index = tabs.findIndex((tab) => tab.id === id);
  if (index < 0 || !mainWindow) return;
  const tab = tabs[index];
  const wasActive = activeTabId === id;
  if (wasActive) detachCurrentView();
  tabs.splice(index, 1);
  if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close();
  if (wasActive) {
    activeTabId = null;
    if (tabs.length) activateTab(tabs[Math.min(index, tabs.length - 1)].id);
    else createTab();
  }
  broadcast();
}

async function navigateTo(input: string, selected?: Tab): Promise<void> {
  const tab = selected ?? activeTab();
  if (!tab || !mainWindow) return;
  const destination = resolveNavigation(input);
  tab.url = destination;
  tab.title = new URL(destination).hostname;
  tab.error = null;
  const wasNew = tab.isNewTab;
  tab.isNewTab = false;
  if (wasNew && activeTabId === tab.id) {
    mainWindow.contentView.addChildView(tab.view);
    updateViewBounds();
  }
  tab.isLoading = true;
  broadcast();
  // Se o bloqueio foi habilitado, nao abrir a pagina antes do motor concluir sua inicializacao.
  if (blockerState.enabled && !blockerState.ready && !blockerState.error && blockerInitialization) {
    await blockerInitialization;
  }
  if (tab.view.webContents.isDestroyed()) return;
  try {
    await tab.view.webContents.loadURL(destination);
  } catch (err) {
    if (tab.view.webContents.isDestroyed()) return;
    tab.error = err instanceof Error ? err.message : 'Falha na navegacao.';
    tab.isLoading = false;
    broadcast();
  }
}

function onKeyShortcut(event: Electron.Event, input: Electron.Input): void {
  if (input.type !== 'keyDown') return;
  const ctrl = input.control || input.meta;
  const key = input.key.toLowerCase();
  if (ctrl && key === 'l') {
    event.preventDefault();
    mainWindow?.webContents.focus();
    mainWindow?.webContents.send('browser:focus-address');
  } else if (ctrl && key === 't') {
    event.preventDefault(); createTab();
  } else if (ctrl && key === 'w') {
    event.preventDefault(); const current = activeTab(); if (current) closeTab(current.id);
  } else if (ctrl && key === 'r') {
    event.preventDefault(); const current = activeTab(); if (current && !current.isNewTab) current.view.webContents.reload();
  } else if (input.alt && key === 'left') {
    event.preventDefault(); goBack();
  } else if (input.alt && key === 'right') {
    event.preventDefault(); goForward();
  }
}

function goBack(): void {
  const tab = activeTab();
  if (tab && tab.view.webContents.navigationHistory.canGoBack()) tab.view.webContents.navigationHistory.goBack();
}
function goForward(): void {
  const tab = activeTab();
  if (tab && tab.view.webContents.navigationHistory.canGoForward()) tab.view.webContents.navigationHistory.goForward();
}

async function initializeBlocker(): Promise<void> {
  try {
    const engine = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, {
      path: path.join(app.getPath('userData'), 'adblock-engine.bin'),
      read: fs.readFile,
      write: fs.writeFile
    });
    blocker = engine;
    if (blockerState.enabled) engine.enableBlockingInSession(session.fromPartition(PARTITION));
    blockerState.ready = true;
    blockerState.error = null;
  } catch (error) {
    // Nao anunciar "protecao ativa" quando nao foi possivel inicializar os filtros.
    blockerState.ready = false;
    blockerState.error = error instanceof Error ? error.message : 'Nao foi possivel carregar os filtros.';
    console.error('Glove: falha ao inicializar bloqueador:', error);
  }
  broadcast();
}

function toggleBlocker(): void {
  blockerState.enabled = !blockerState.enabled;
  if (blocker) {
    const browsingSession = session.fromPartition(PARTITION);
    if (blockerState.enabled) blocker.enableBlockingInSession(browsingSession);
    else blocker.disableBlockingInSession(browsingSession);
  }
  preferences.adblockEnabled = blockerState.enabled;
  savePreferences();
  broadcast();
  // Recarrega apenas a aba visivel; outras abas receberao a nova politica em requests futuros.
  const tab = activeTab();
  if (tab && !tab.isNewTab) tab.view.webContents.reload();
}

function authorizeUI(event: IpcMainInvokeEvent): void {
  if (!mainWindow || event.sender.id !== mainWindow.webContents.id) {
    throw new Error('Esta acao so pode ser executada pela interface do navegador.');
  }
}

function registerIPC(): void {
  ipcMain.handle('browser:get-state', (event) => { authorizeUI(event); return state(); });
  ipcMain.handle('browser:new-tab', (event, url?: string) => { authorizeUI(event); createTab(url); });
  ipcMain.handle('browser:activate-tab', (event, id: number) => { authorizeUI(event); activateTab(id); });
  ipcMain.handle('browser:close-tab', (event, id: number) => { authorizeUI(event); closeTab(id); });
  ipcMain.handle('browser:navigate', (event, url: string) => { authorizeUI(event); return navigateTo(url); });
  ipcMain.handle('browser:back', (event) => { authorizeUI(event); goBack(); });
  ipcMain.handle('browser:forward', (event) => { authorizeUI(event); goForward(); });
  ipcMain.handle('browser:reload', (event) => { authorizeUI(event); const tab = activeTab(); if (tab && !tab.isNewTab) tab.view.webContents.reload(); });
  ipcMain.handle('browser:stop', (event) => { authorizeUI(event); activeTab()?.view.webContents.stop(); });
  ipcMain.handle('browser:toggle-blocker', (event) => { authorizeUI(event); toggleBlocker(); });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 880,
    minHeight: 540,
    backgroundColor: '#10141e',
    title: 'Glove Browser',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  });
  mainWindow.on('resize', updateViewBounds);
  mainWindow.on('closed', () => {
    for (const tab of tabs) if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close();
    tabs = []; activeTabId = null; mainWindow = null;
  });
  mainWindow.webContents.on('before-input-event', (event, input) => onKeyShortcut(event, input));
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  mainWindow.webContents.on('did-finish-load', () => broadcast());

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) void mainWindow.loadURL(devUrl);
  else void mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  createTab();
}

app.whenReady().then(() => {
  loadPreferences();
  const browsingSession = session.fromPartition(PARTITION);
  // Para o MVP, negar por padrao APIs sensiveis ate existir um dialogo de permissoes.
  browsingSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  browsingSession.setPermissionCheckHandler(() => false);
  registerIPC();
  createWindow();
  blockerInitialization = initializeBlocker();
}).catch((error) => { console.error('Glove: erro de inicializacao', error); app.quit(); });

app.on('window-all-closed', () => app.quit());
