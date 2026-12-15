import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { BrowserState } from '../contracts/browser-state';
import {
  EventChannel,
  InvokeChannel,
  type InvokeChannelName,
  type InvokeInput,
  type InvokeOutput,
} from '../contracts/channels';
import type { GloveAPI, Unsubscribe } from '../contracts/glove-api';
import type { Result } from '../contracts/result';

/**
 * Expõe à UI apenas funções nomeadas, derivadas do contrato (ADR-0008). Nenhuma página web
 * recebe este preload: ele só existe na janela da UI do navegador.
 */
function invoke<C extends InvokeChannelName>(
  channel: C,
  ...input: InvokeInput<C> extends undefined ? [InvokeInput<C>?] : [InvokeInput<C>]
): Promise<Result<InvokeOutput<C>>> {
  return ipcRenderer.invoke(channel, ...input) as Promise<Result<InvokeOutput<C>>>;
}

function subscribe(channel: string, callback: (payload: unknown) => void): Unsubscribe {
  const listener = (_event: IpcRendererEvent, payload: unknown) => {
    callback(payload);
  };
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: GloveAPI = {
  browser: {
    getState: () => invoke(InvokeChannel.getState),
    togglePresenting: () => invoke(InvokeChannel.togglePresenting),
    toggleGameMode: () => invoke(InvokeChannel.toggleGameMode),
    onStateChanged: (callback) =>
      subscribe(EventChannel.stateChanged, (state) => {
        // O principal é a única origem deste evento e publica sempre um BrowserState.
        callback(state as BrowserState);
      }),
    onFocusAddress: (callback) =>
      subscribe(EventChannel.focusAddress, () => {
        callback();
      }),
    onOpenFind: (callback) =>
      subscribe(EventChannel.openFind, () => {
        callback();
      }),
    onOpenHistory: (callback) =>
      subscribe(EventChannel.openHistory, () => {
        callback();
      }),
    onOpenBookmarks: (callback) =>
      subscribe(EventChannel.openBookmarks, () => {
        callback();
      }),
    onOpenTaskManager: (callback) =>
      subscribe(EventChannel.openTaskManager, () => {
        callback();
      }),
    onOpenSavedTabs: (callback) =>
      subscribe(EventChannel.openSavedTabs, () => {
        callback();
      }),
    onOpenTabSearch: (callback) =>
      subscribe(EventChannel.openTabSearch, () => {
        callback();
      }),
    onOpenDownloads: (callback) =>
      subscribe(EventChannel.openDownloads, () => {
        callback();
      }),
    onOpenClearData: (callback) =>
      subscribe(EventChannel.openClearData, () => {
        callback();
      }),
  },
  tabs: {
    open: (address) => invoke(InvokeChannel.openTab, address),
    openInBackground: (address) => invoke(InvokeChannel.openTabInBackground, address),
    activate: (tabId) => invoke(InvokeChannel.activateTab, tabId),
    close: (tabId) => invoke(InvokeChannel.closeTab, tabId),
    move: (tabId, toIndex) => invoke(InvokeChannel.moveTab, { tabId, toIndex }),
    navigate: (address) => invoke(InvokeChannel.navigate, address),
    goBack: () => invoke(InvokeChannel.goBack),
    goForward: () => invoke(InvokeChannel.goForward),
    reload: () => invoke(InvokeChannel.reload),
    stop: () => invoke(InvokeChannel.stop),
    resetZoom: () => invoke(InvokeChannel.resetZoom),
    continueInsecure: () => invoke(InvokeChannel.continueInsecure),
    findInPage: (text, forward) => invoke(InvokeChannel.findInPage, { text, forward }),
    stopFindInPage: () => invoke(InvokeChannel.stopFindInPage),
    openBlockedPopup: (index) => invoke(InvokeChannel.openBlockedPopup, index),
    fossil: () => invoke(InvokeChannel.getFossil),
    openReader: () => invoke(InvokeChannel.openReader),
    releaseCpu: () => invoke(InvokeChannel.releaseCpu),
    toggleNetworkCut: () => invoke(InvokeChannel.toggleNetworkCut),
    toggleMute: (tabId) => invoke(InvokeChannel.toggleMute, tabId),
    toggleMiniPlayer: () => invoke(InvokeChannel.toggleMiniPlayer),
    showMenu: (tabId) => invoke(InvokeChannel.showTabMenu, tabId),
    showLinkMenu: (url) => invoke(InvokeChannel.showLinkMenu, url),
    showAddressMenu: (field) => invoke(InvokeChannel.showAddressMenu, field),
    showHistoryMenu: (direction) => invoke(InvokeChannel.showHistoryMenu, direction),
    split: (tabId) => invoke(InvokeChannel.splitTab, tabId),
    unsplit: () => invoke(InvokeChannel.unsplitTabs),
    dragSplit: (areaWidth) => invoke(InvokeChannel.dragSplit, areaWidth),
    endSplitDrag: () => invoke(InvokeChannel.endSplitDrag),
    setSplitRatio: (ratio) => invoke(InvokeChannel.setSplitRatio, ratio),
    openNormally: () => invoke(InvokeChannel.openNormally),
    releaseDiet: () => invoke(InvokeChannel.releaseDiet),
  },
  blocker: {
    toggle: () => invoke(InvokeChannel.toggleBlocker),
    toggleSite: () => invoke(InvokeChannel.toggleSiteProtection),
    toggleVault: () => invoke(InvokeChannel.toggleVault),
    toggleScripts: () => invoke(InvokeChannel.toggleScripts),
    toggleVirtualGamepad: () => invoke(InvokeChannel.toggleVirtualGamepad),
    toggleUdp: () => invoke(InvokeChannel.toggleUdp),
    setFilterUpdates: (enabled) => invoke(InvokeChannel.setFilterUpdates, enabled),
  },
  windows: {
    openPrivate: () => invoke(InvokeChannel.openPrivateWindow),
    openTor: () => invoke(InvokeChannel.openTorWindow),
  },
  permissions: {
    answer: (promptId, answer) => invoke(InvokeChannel.answerPermission, { promptId, answer }),
    revoke: (site, kind) => invoke(InvokeChannel.revokePermission, { site, kind }),
    diary: () => invoke(InvokeChannel.permissionDiary),
  },
  tor: {
    retry: () => invoke(InvokeChannel.retryTor),
    newIdentity: () => invoke(InvokeChannel.newTorIdentity),
  },
  protocols: {
    answer: (promptId, open) => invoke(InvokeChannel.answerExternalProtocol, { promptId, open }),
  },
  screenShare: {
    sources: (promptId) => invoke(InvokeChannel.screenShareSources, promptId),
    answer: (promptId, sourceId, audio) =>
      invoke(InvokeChannel.answerScreenShare, { promptId, sourceId, audio }),
  },
  settings: {
    setSearchEngine: (id) => invoke(InvokeChannel.setSearchEngine, id),
    setResourceProfile: (profile) => invoke(InvokeChannel.setResourceProfile, profile),
    setThirdPartyCookies: (block) => invoke(InvokeChannel.setThirdPartyCookies, block),
    removeSiteException: (site) => invoke(InvokeChannel.removeSiteException, site),
    setAskDownloadLocation: (ask) => invoke(InvokeChannel.setAskDownloadLocation, ask),
    setQuarantineExternalLinks: (quarantine) =>
      invoke(InvokeChannel.setQuarantineExternalLinks, quarantine),
    setSpellcheck: (enabled) => invoke(InvokeChannel.setSpellcheck, enabled),
    setBatterySaver: (saver) => invoke(InvokeChannel.setBatterySaver, saver),
    setRestoreSession: (restore) => invoke(InvokeChannel.setRestoreSession, restore),
    setAutoUpdate: (enabled) => invoke(InvokeChannel.setAutoUpdate, enabled),
    setProxy: (proxy) => invoke(InvokeChannel.setProxy, proxy),
    setSecureDns: (secureDns) => invoke(InvokeChannel.setSecureDns, secureDns),
    setClearOnExit: (settings) => invoke(InvokeChannel.setClearOnExit, settings),
    setForgetSitesAfter: (days) => invoke(InvokeChannel.setForgetSitesAfter, days),
    setArchiveIdleTabsAfter: (days) => invoke(InvokeChannel.setArchiveIdleTabsAfter, days),
    setSearchShortcuts: (shortcuts) => invoke(InvokeChannel.setSearchShortcuts, shortcuts),
    forgottenSites: () => invoke(InvokeChannel.forgottenSites),
    setAppearance: (appearance) => invoke(InvokeChannel.setAppearance, appearance),
    setForceDarkPages: (force) => invoke(InvokeChannel.setForceDarkPages, force),
    setLessMotion: (less) => invoke(InvokeChannel.setLessMotion, less),
    setAutoMiniPlayer: (auto) => invoke(InvokeChannel.setAutoMiniPlayer, auto),
    setBookmarksBar: (shown) => invoke(InvokeChannel.setBookmarksBar, shown),
    removeCpuException: (site) => invoke(InvokeChannel.removeCpuException, site),
    forgetFingerprinter: (site) => invoke(InvokeChannel.forgetFingerprinter, site),
    removeVaultSite: (site) => invoke(InvokeChannel.removeVaultSite, site),
    removeScriptsOffSite: (site) => invoke(InvokeChannel.removeScriptsOffSite, site),
    setVirtualGamepad: (settings) => invoke(InvokeChannel.setVirtualGamepad, settings),
    removeVirtualGamepadSite: (site) => invoke(InvokeChannel.removeVirtualGamepadSite, site),
    removeUdpSite: (site) => invoke(InvokeChannel.removeUdpSite, site),
  },
  downloads: {
    pause: (id) => invoke(InvokeChannel.pauseDownload, id),
    resume: (id) => invoke(InvokeChannel.resumeDownload, id),
    cancel: (id) => invoke(InvokeChannel.cancelDownload, id),
    retry: (id) => invoke(InvokeChannel.retryDownload, id),
    showInFolder: (id) => invoke(InvokeChannel.showDownloadInFolder, id),
    clear: () => invoke(InvokeChannel.clearDownloads),
  },
  history: {
    search: (query, before, site = null) =>
      invoke(InvokeChannel.searchHistory, { query, before, site }),
    remove: (id) => invoke(InvokeChannel.removeHistoryEntry, id),
    topSites: () => invoke(InvokeChannel.topSites, undefined),
    hideTopSite: (site) => invoke(InvokeChannel.hideTopSite, site),
    clear: () => invoke(InvokeChannel.clearHistory),
  },
  browsingData: {
    clear: (input) => invoke(InvokeChannel.clearBrowsingData, input),
  },
  bookmarks: {
    list: () => invoke(InvokeChannel.listBookmarks),
    bar: () => invoke(InvokeChannel.listBookmarksBar),
    showFolderMenu: (id, x, y) => invoke(InvokeChannel.showBookmarkFolderMenu, { id, x, y }),
    toggle: () => invoke(InvokeChannel.toggleBookmark),
    createFolder: (parentId, title) =>
      invoke(InvokeChannel.createBookmarkFolder, { parentId, title }),
    rename: (id, title) => invoke(InvokeChannel.renameBookmark, { id, title }),
    move: (id, parentId) => invoke(InvokeChannel.moveBookmark, { id, parentId }),
    remove: (id) => invoke(InvokeChannel.removeBookmark, id),
    import: () => invoke(InvokeChannel.importBookmarks),
    export: () => invoke(InvokeChannel.exportBookmarks),
    sources: () => invoke(InvokeChannel.bookmarkSources),
    importFrom: (source) => invoke(InvokeChannel.importBookmarksFrom, source),
  },
  backup: {
    export: (password) => invoke(InvokeChannel.exportBackup, { password }),
    import: (password) => invoke(InvokeChannel.importBackup, { password }),
  },
  sync: {
    status: () => invoke(InvokeChannel.syncStatus),
    enable: (password) => invoke(InvokeChannel.enableSync, { password }),
    disable: () => invoke(InvokeChannel.disableSync),
    now: () => invoke(InvokeChannel.syncNow),
  },
  suggestions: {
    query: (text) => invoke(InvokeChannel.suggestAddresses, text),
  },
  customFilters: {
    get: () => invoke(InvokeChannel.getCustomFilters),
    setRules: (text) => invoke(InvokeChannel.setCustomRules, text),
    addList: (url) => invoke(InvokeChannel.addCustomList, url),
    removeList: (url) => invoke(InvokeChannel.removeCustomList, url),
  },
  tasks: {
    list: () => invoke(InvokeChannel.listTasks),
    suspend: (target) => invoke(InvokeChannel.suspendTask, target),
    close: (target) => invoke(InvokeChannel.closeTask, target),
    tabMemory: (tabId) => invoke(InvokeChannel.tabMemory, tabId),
  },
  savedTabs: {
    saveWindow: () => invoke(InvokeChannel.saveWindowTabs),
    list: () => invoke(InvokeChannel.listSavedTabs),
    open: (ids) => invoke(InvokeChannel.openSavedTabs, ids),
    remove: (ids) => invoke(InvokeChannel.removeSavedTabs, ids),
  },
  connections: {
    list: () => invoke(InvokeChannel.listConnections),
  },
  trackers: {
    report: () => invoke(InvokeChannel.trackerReport),
  },
  app: {
    about: () => invoke(InvokeChannel.getAbout),
  },
  ui: {
    setOverlay: (overlay) => invoke(InvokeChannel.setOverlay, overlay),
  },
};

contextBridge.exposeInMainWorld('glove', api);
