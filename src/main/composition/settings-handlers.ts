import type { SecureDnsSettings } from '../../contracts/secure-dns';
import type { SessionSaver } from '../application/session-saver';
import {
  removeSiteException,
  revokePermission,
  setAskDownloadLocation,
  setQuarantineExternalLinks,
  setAutoUpdate,
  setClearOnExit,
  setProxy,
  setResourceProfile,
  setRestoreSession,
  setSearchEngine,
  setSecureDns,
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
  /** Reaplica o proxy em toda sessão aberta (FEAT-033). */
  reapplyProxy: () => Promise<void>;
  /** Aplica o DNS sobre HTTPS no processo inteiro (FEAT-040). */
  applySecureDns: (settings: SecureDnsSettings) => void;
};

/** Pedidos da página de configurações (FEAT-008) que gravam uma preferência. */
export function settingsHandlers({
  settings,
  session,
  updates,
  reapplyProxy,
  applySecureDns,
}: SettingsHandlerDependencies): Pick<
  IpcHandlers,
  | 'permissions:revoke'
  | 'blocker:remove-exception'
  | 'settings:set-search-engine'
  | 'settings:set-resource-profile'
  | 'settings:set-third-party-cookies'
  | 'settings:set-ask-download-location'
  | 'settings:set-quarantine-external-links'
  | 'settings:set-restore-session'
  | 'settings:set-auto-update'
  | 'settings:set-proxy'
  | 'settings:set-secure-dns'
  | 'settings:set-clear-on-exit'
> {
  return {
    'permissions:revoke': ({ site, kind }) => revokePermission(settings(), site, kind),
    'blocker:remove-exception': (site) => removeSiteException(settings(), site),
    'settings:set-search-engine': (id) => setSearchEngine(settings(), id),
    'settings:set-resource-profile': (profile) => setResourceProfile(settings(), profile),
    'settings:set-third-party-cookies': (block) => setThirdPartyCookies(settings(), block),
    'settings:set-ask-download-location': (ask) => setAskDownloadLocation(settings(), ask),
    'settings:set-quarantine-external-links': (quarantine) =>
      setQuarantineExternalLinks(settings(), quarantine),
    'settings:set-restore-session': (restore) => setRestoreSession(settings(), restore, session),
    'settings:set-auto-update': (enabled) => setAutoUpdate(settings(), enabled, updates),
    'settings:set-proxy': (proxy) => setProxy(settings(), proxy, { applyProxy: reapplyProxy }),
    'settings:set-secure-dns': (secureDns) =>
      setSecureDns(settings(), secureDns, { apply: applySecureDns }),
    'settings:set-clear-on-exit': (clearOnExit) => setClearOnExit(settings(), clearOnExit),
  };
}
