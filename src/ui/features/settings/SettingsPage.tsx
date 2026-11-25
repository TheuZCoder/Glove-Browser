import { X } from 'lucide-react';
import type { BlockerState } from '../../../contracts/browser-state';
import type { PermissionKind } from '../../../contracts/permissions';
import type { ResourceProfile, SearchEngineId, SettingsState } from '../../../contracts/settings';
import { t } from '../../i18n';
import { useEscape } from '../../shared/use-escape';
import { AboutSection } from './AboutSection';
import { BlockerSection } from './BlockerSection';
import { ClearDataSection } from './ClearDataSection';
import {
  DownloadsSection,
  PrivacySection,
  ResourcesSection,
  SearchSection,
  StartupSection,
  UpdatesSection,
} from './PreferenceSections';
import { ProxySection } from './ProxySection';
import { SecureDnsSection } from './SecureDnsSection';
import { SitePermissionsSection } from './SitePermissionsSection';

export type SettingsActions = {
  onClose: () => void;
  onSetSearchEngine: (id: SearchEngineId) => void;
  onSetResourceProfile: (profile: ResourceProfile) => void;
  onSetThirdPartyCookies: (block: boolean) => void;
  onSetAskDownloadLocation: (ask: boolean) => void;
  onSetRestoreSession: (restore: boolean) => void;
  onSetAutoUpdate: (enabled: boolean) => void;
  onToggleBlocker: () => void;
  onSetFilterUpdates: (enabled: boolean) => void;
  onRemoveException: (site: string) => void;
  onRevokePermission: (site: string, kind: PermissionKind) => void;
  onOpenLicenses: () => void;
  onOpenTaskManager: () => void;
};

type SettingsPageProps = SettingsActions & {
  settings: SettingsState;
  blocker: BlockerState;
};

/**
 * Página de configurações (FEAT-008, RF-DAT-05). Desenhada pela UI por cima da área da
 * página, como os painéis (BUG-001). Toda mudança vale na hora, exceto cookies de terceiros.
 */
export function SettingsPage(props: SettingsPageProps) {
  const { settings, onClose } = props;
  const text = t.settings;

  useEscape(onClose);

  return (
    <main className="settings-page" aria-labelledby="settings-title">
      <div className="settings-content">
        <header className="settings-head">
          <h1 id="settings-title">{text.title}</h1>
          <button type="button" className="icon-button" aria-label={text.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <SearchSection {...props} />
        <ResourcesSection {...props} />
        <PrivacySection {...props} />
        <ClearDataSection />
        <ProxySection proxy={settings.proxy} />
        <SecureDnsSection secureDns={settings.secureDns} />
        <StartupSection {...props} />
        <UpdatesSection {...props} />
        <DownloadsSection {...props} />
        <BlockerSection {...props} />
        <SitePermissionsSection {...props} />
        <AboutSection {...props} />
      </div>
    </main>
  );
}
