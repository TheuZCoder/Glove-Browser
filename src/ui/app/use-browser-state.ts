import { DEFAULT_VIRTUAL_GAMEPAD } from '../../contracts/virtual-gamepad';
import { useEffect, useState } from 'react';
import type { BrowserState } from '../../contracts/browser-state';
import { NO_PROXY } from '../../contracts/proxy';
import { SYSTEM_SECURE_DNS } from '../../contracts/secure-dns';
import type { GloveError } from '../../contracts/result';

const INITIAL_STATE: BrowserState = {
  tabs: [],
  activeTabId: null,
  isPrivate: false,
  blocker: {
    enabled: true,
    ready: false,
    error: null,
    sessionBlocked: { ads: 0, trackers: 0 },
    exceptions: [],
    filters: { updatedAt: null, updatesEnabled: true, updateFailed: false },
  },
  permissionPrompt: null,
  screenSharePrompt: null,
  externalProtocolPrompt: null,
  downloads: [],
  proxied: false,
  tor: null,
  presenting: false,
  gameMode: false,
  split: null,
  bookmarksRevision: 0,
  settings: {
    searchEngine: null,
    resourceProfile: 'balanced',
    blockThirdPartyCookies: true,
    thirdPartyCookiesBlockedNow: true,
    sitePermissions: [],
    askDownloadLocation: true,
    restoreSession: false,
    clearOnExit: { enabled: false, keepSites: [] },
    forgetSitesAfter: 90,
    archiveIdleTabsAfter: null,
    searchShortcuts: [],
    autoUpdate: true,
    updateStatus: 'unsupported',
    proxy: NO_PROXY,
    secureDns: SYSTEM_SECURE_DNS,
    cpuUnlimitedSites: [],
    learnedFingerprinters: [],
    quarantineExternalLinks: true,
    vaultSites: [],
    scriptsOffSites: [],
    virtualGamepadSites: [],
    udpSites: [],
    virtualGamepad: DEFAULT_VIRTUAL_GAMEPAD,
    spellcheck: false,
    spellcheckAvailable: false,
    appearance: 'dark',
    forceDarkPages: false,
    forceDarkPagesNow: false,
    lessMotion: false,
    lessMotionNow: false,
    autoMiniPlayer: true,
    bookmarksBar: false,
    batterySaver: true,
    batterySavingNow: false,
  },
};

/** Assina o estado publicado pelo processo principal. */
export function useBrowserState(onError: (error: GloveError) => void): BrowserState {
  const [state, setState] = useState<BrowserState>(INITIAL_STATE);

  useEffect(() => {
    const unsubscribe = window.glove.browser.onStateChanged(setState);
    void window.glove.browser.getState().then((result) => {
      if (result.ok) setState(result.value);
      else onError(result.error);
    });
    return unsubscribe;
  }, [onError]);

  return state;
}
