import type { SecureDnsSettings } from '../../contracts/secure-dns';
import type { Appearance } from '../../contracts/settings';
import type { SessionSaver } from '../application/session-saver';
import {
  removeSiteException,
  revokePermission,
  setAppearance,
  setAskDownloadLocation,
  setForceDarkPages,
  setLessMotion,
  setAutoMiniPlayer,
  setQuarantineExternalLinks,
  setAutoUpdate,
  setClearOnExit,
  setForgetSitesAfter,
  setArchiveIdleTabsAfter,
  setSearchShortcuts,
  setProxy,
  setResourceProfile,
  setBatterySaver,
  setRestoreSession,
  setSearchEngine,
  setSecureDns,
  setSpellcheck,
  setThirdPartyCookies,
  type SettingsDependencies,
} from '../application/settings-commands';
import type { UpdateService } from '../application/update-service';
import type { IpcHandlers } from '../ipc/router';

export type SettingsHandlerDependencies = {
  /** Lido a cada pedido: as preferências mudam a cada gravação. */
  settings: () => SettingsDependencies;
  session: Pick<SessionSaver, 'flush' | 'forget'>;
  updates: Pick<UpdateService, 'reschedule'>;
  /** Reaplicam o proxy (FEAT-033) e o corretor ortográfico (FEAT-099) em toda sessão aberta. */
  sessions: { reapplyProxy(): Promise<void>; reapplySpellcheck(): void };
  /** Aplica o DNS sobre HTTPS no processo inteiro (FEAT-040). */
  applySecureDns: (settings: SecureDnsSettings) => void;
  /** Troca o tema da interface e o que os sites veem (FEAT-065). */
  applyAppearance: (appearance: Appearance) => void;
};

/** Pedidos da página de configurações (FEAT-008) que gravam uma preferência. */
export function settingsHandlers({
  settings,
  session,
  updates,
  sessions,
  applySecureDns,
  applyAppearance,
}: SettingsHandlerDependencies): Pick<
  IpcHandlers,
  | 'permissions:revoke'
  | 'blocker:remove-exception'
  | 'settings:set-search-engine'
  | 'settings:set-resource-profile'
  | 'settings:set-battery-saver'
  | 'settings:set-third-party-cookies'
  | 'settings:set-ask-download-location'
  | 'settings:set-quarantine-external-links'
  | 'settings:set-spellcheck'
  | 'settings:set-restore-session'
  | 'settings:set-auto-update'
  | 'settings:set-proxy'
  | 'settings:set-secure-dns'
  | 'settings:set-clear-on-exit'
  | 'settings:set-forget-sites-after'
  | 'settings:set-archive-idle-tabs-after'
  | 'settings:set-search-shortcuts'
  | 'settings:set-appearance'
  | 'settings:set-force-dark-pages'
  | 'settings:set-less-motion'
  | 'settings:set-auto-mini-player'
> {
  return {
    'permissions:revoke': ({ site, kind }) => revokePermission(settings(), site, kind),
    'blocker:remove-exception': (site) => removeSiteException(settings(), site),
    'settings:set-search-engine': (id) => setSearchEngine(settings(), id),
    'settings:set-resource-profile': (profile) => setResourceProfile(settings(), profile),
    'settings:set-battery-saver': (saver) => setBatterySaver(settings(), saver),
    'settings:set-third-party-cookies': (block) => setThirdPartyCookies(settings(), block),
    'settings:set-ask-download-location': (ask) => setAskDownloadLocation(settings(), ask),
    'settings:set-quarantine-external-links': (quarantine) =>
      setQuarantineExternalLinks(settings(), quarantine),
    'settings:set-restore-session': (restore) => setRestoreSession(settings(), restore, session),
    'settings:set-auto-update': (enabled) => setAutoUpdate(settings(), enabled, updates),
    'settings:set-spellcheck': (enabled) =>
      setSpellcheck(settings(), enabled, {
        apply: () => {
          sessions.reapplySpellcheck();
        },
      }),
    'settings:set-proxy': (proxy) =>
      setProxy(settings(), proxy, { applyProxy: () => sessions.reapplyProxy() }),
    'settings:set-secure-dns': (secureDns) =>
      setSecureDns(settings(), secureDns, { apply: applySecureDns }),
    'settings:set-clear-on-exit': (clearOnExit) => setClearOnExit(settings(), clearOnExit),
    'settings:set-forget-sites-after': (days) => setForgetSitesAfter(settings(), days),
    'settings:set-archive-idle-tabs-after': (days) => setArchiveIdleTabsAfter(settings(), days),
    'settings:set-search-shortcuts': (shortcuts) => setSearchShortcuts(settings(), shortcuts),
    'settings:set-appearance': (appearance) =>
      setAppearance(settings(), appearance, { apply: applyAppearance }),
    'settings:set-force-dark-pages': (force) => setForceDarkPages(settings(), force),
    'settings:set-less-motion': (less) => setLessMotion(settings(), less),
    'settings:set-auto-mini-player': (auto) => setAutoMiniPlayer(settings(), auto),
  };
}
