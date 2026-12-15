import type { BrowserState } from '../../contracts/browser-state';
import type { BlockerService } from '../application/blocker-service';
import type { PermissionService } from '../application/permission-service';
import type { ScreenShareService } from '../application/screen-share-service';
import type { TorService } from '../application/tor-service';
import type { UpdateService } from '../application/update-service';
import { listDecisions } from '../domain/permissions/site-permissions';
import type { Preferences } from '../domain/preferences';
import { proxyRulesFor } from '../domain/proxy';
import { spellcheckAvailable } from '../domain/spellcheck/spellcheck';
import type { BrowserRuntime } from './runtime';

/** De onde vem o estado que a UI de cada janela recebe. */
export type SnapshotSources = {
  blocker: BlockerService;
  permissions: PermissionService;
  /** Pedidos de compartilhar a tela (FEAT-160) e o modo tela compartilhada (FEAT-061). */
  screenShare: Pick<ScreenShareService, 'promptFor'> & { isPresenting: () => boolean };
  torService: TorService;
  updates: UpdateService;
  preferences: () => Preferences;
  /** O que vale nesta execução para cookies de terceiros: só muda ao reiniciar (ADR-0011). */
  /**
   * As preferências lidas ao abrir: o que virou opção do Chromium (cookies de terceiros,
   * ADR-0011; modo escuro forçado, FEAT-065) só muda ao reiniciar.
   */
  startupPreferences: () => Preferences;
  /** Modo jogo (FEAT-151). */
  gameMode: () => boolean;
  /** A economia na bateria está valendo agora (FEAT-080). */
  batterySaving: () => boolean;
  /** Muda a cada gravação nos favoritos, para a barra de favoritos (FEAT-162). */
  bookmarksRevision: () => number;
};

/** O estado completo de uma janela, como a UI recebe. */
export function browserSnapshot(
  { tabs, scope, downloads, tor }: BrowserRuntime,
  { blocker, permissions, screenShare, torService, updates, ...sources }: SnapshotSources,
): BrowserState {
  const preferences = sources.preferences();
  return {
    tabs: tabs.snapshot(),
    activeTabId: tabs.activeId,
    isPrivate: scope === 'private',
    blocker: blocker.snapshot(scope),
    permissionPrompt: permissions.promptFor(tabs.activeContentsId()),
    screenSharePrompt: screenShare.promptFor(tabs.activeContentsId()),
    externalProtocolPrompt: tabs.pageTools.activeExternalPrompt(),
    downloads: downloads.snapshot(),
    proxied: tor || proxyRulesFor(preferences.proxy, scope) !== null,
    tor: tor ? torService.state : null,
    presenting: screenShare.isPresenting(),
    gameMode: sources.gameMode(),
    split: tabs.splitView.state,
    bookmarksRevision: sources.bookmarksRevision(),
    settings: {
      searchEngine: preferences.searchEngine,
      resourceProfile: preferences.resourceProfile,
      blockThirdPartyCookies: preferences.blockThirdPartyCookies,
      thirdPartyCookiesBlockedNow: sources.startupPreferences().blockThirdPartyCookies,
      sitePermissions: listDecisions(permissions.savedDecisions),
      askDownloadLocation: preferences.askDownloadLocation,
      restoreSession: preferences.restoreSession,
      autoUpdate: preferences.autoUpdate,
      updateStatus: updates.status,
      proxy: preferences.proxy,
      secureDns: preferences.secureDns,
      clearOnExit: preferences.clearOnExit,
      forgetSitesAfter: preferences.forgetSitesAfter,
      archiveIdleTabsAfter: preferences.archiveIdleTabsAfter,
      searchShortcuts: preferences.searchShortcuts,
      cpuUnlimitedSites: preferences.cpuUnlimitedSites,
      learnedFingerprinters: preferences.learnedFingerprinters,
      quarantineExternalLinks: preferences.quarantineExternalLinks,
      vaultSites: preferences.vaultSites,
      scriptsOffSites: preferences.scriptsOffSites,
      virtualGamepadSites: preferences.virtualGamepadSites,
      udpSites: preferences.udpSites,
      virtualGamepad: preferences.virtualGamepad,
      spellcheck: preferences.spellcheck,
      spellcheckAvailable: spellcheckAvailable(process.platform),
      appearance: preferences.appearance,
      forceDarkPages: preferences.forceDarkPages,
      forceDarkPagesNow: sources.startupPreferences().forceDarkPages,
      lessMotion: preferences.lessMotion,
      lessMotionNow: sources.startupPreferences().lessMotion,
      batterySaver: preferences.batterySaver,
      autoMiniPlayer: preferences.autoMiniPlayer,
      bookmarksBar: preferences.bookmarksBar,
      batterySavingNow: sources.batterySaving(),
    },
  };
}
