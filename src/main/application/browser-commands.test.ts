import { describe, expect, it, vi } from 'vitest';
import type { BrowserCommand } from '../domain/shortcuts';
import { executeBrowserCommand, type BrowserCommandDependencies } from './browser-commands';

function dependencies(canReopenClosed = true) {
  const tabs = {
    open: vi.fn(),
    closeActive: vi.fn(),
    reload: vi.fn(),
    goBy: vi.fn(),
    activateNext: vi.fn(),
    moveActive: vi.fn(),
    reopenClosed: vi.fn(),
    zoomActive: vi.fn(),
    toggleNetworkCut: vi.fn(),
    toggleMute: vi.fn(),
    openReader: vi.fn(() => Promise.resolve(true)),
    activateAt: vi.fn(),
    stop: vi.fn(),
  };
  const window = {
    focusAddressBar: vi.fn(),
    openWindow: vi.fn(),
    openPrivateWindow: vi.fn(),
    openFindBar: vi.fn(),
    openHistory: vi.fn(),
    toggleBookmark: vi.fn(),
    openBookmarks: vi.fn(),
    openTaskManager: vi.fn(),
    saveTabs: vi.fn(),
    reopenClosedWindow: vi.fn(),
    openTabSearch: vi.fn(),
    openDownloads: vi.fn(),
    openClearData: vi.fn(),
    togglePresenting: vi.fn(),
    toggleGameMode: vi.fn(),
    toggleBookmarksBar: vi.fn(),
    toggleFullScreen: vi.fn(),
    printPage: vi.fn(),
    savePage: vi.fn(),
    capturePage: vi.fn(),
  };
  // Modo mini (FEAT-125): o atalho chama o `toggle` do modo mini da janela.
  const toggleMiniPlayer = vi.fn(() => Promise.resolve());
  const miniPlayers = {
    toggle: toggleMiniPlayer,
    windowAway: vi.fn(),
    switched: vi.fn(),
  };
  const all: BrowserCommandDependencies = {
    tabs: { ...tabs, miniPlayers, canReopenClosed },
    ...window,
  };
  return { all, calls: { ...tabs, toggleMiniPlayer, ...window } };
}

const CASES: [BrowserCommand, string, unknown[]][] = [
  ['focus-address', 'focusAddressBar', []],
  ['open-tab', 'open', []],
  ['open-window', 'openWindow', []],
  ['open-private-window', 'openPrivateWindow', []],
  ['close-active-tab', 'closeActive', []],
  ['reload', 'reload', []],
  ['go-back', 'goBy', [-1]],
  ['go-forward', 'goBy', [1]],
  ['find-in-page', 'openFindBar', []],
  ['next-tab', 'activateNext', [1]],
  ['previous-tab', 'activateNext', [-1]],
  ['move-tab-left', 'moveActive', [-1]],
  ['move-tab-right', 'moveActive', [1]],
  ['reopen-closed-tab', 'reopenClosed', []],
  ['open-history', 'openHistory', []],
  ['toggle-bookmark', 'toggleBookmark', []],
  ['open-bookmarks', 'openBookmarks', []],
  ['open-task-manager', 'openTaskManager', []],
  ['save-tabs', 'saveTabs', []],
  ['open-tab-search', 'openTabSearch', []],
  ['open-downloads', 'openDownloads', []],
  ['open-clear-data', 'openClearData', []],
  ['zoom-in', 'zoomActive', [1]],
  ['zoom-out', 'zoomActive', [-1]],
  ['zoom-reset', 'zoomActive', [0]],
  ['toggle-network-cut', 'toggleNetworkCut', []],
  ['toggle-mute', 'toggleMute', []],
  ['toggle-mini-player', 'toggleMiniPlayer', []],
  ['toggle-presenting', 'togglePresenting', []],
  ['toggle-game-mode', 'toggleGameMode', []],
  ['toggle-bookmarks-bar', 'toggleBookmarksBar', []],
  ['open-reader', 'openReader', []],
  ['reload-ignoring-cache', 'reload', [true]],
  ['stop-loading', 'stop', []],
  ['toggle-fullscreen', 'toggleFullScreen', []],
  ['select-tab-1', 'activateAt', [1]],
  ['select-tab-8', 'activateAt', [8]],
  ['select-last-tab', 'activateAt', [9]],
  ['print-page', 'printPage', []],
  ['save-page', 'savePage', []],
];

describe('executeBrowserCommand', () => {
  it.each(CASES)('%s chama só %s', (command, action, args) => {
    const { all, calls } = dependencies();
    executeBrowserCommand(command, all);
    for (const [name, fn] of Object.entries(calls)) {
      if (name === action) expect(fn).toHaveBeenCalledExactlyOnceWith(...args);
      else expect(fn).not.toHaveBeenCalled();
    }
  });

  it('Ctrl+Shift+T sem aba fechada na janela reabre a última janela fechada (FEAT-148)', () => {
    const { all, calls } = dependencies(false);
    executeBrowserCommand('reopen-closed-tab', all);
    expect(calls.reopenClosedWindow).toHaveBeenCalledOnce();
    expect(calls.reopenClosed).not.toHaveBeenCalled();
  });
});
