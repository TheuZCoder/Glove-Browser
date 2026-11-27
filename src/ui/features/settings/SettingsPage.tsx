import type { BlockerState } from '../../../contracts/browser-state';
import type { PermissionKind } from '../../../contracts/permissions';
import type {
  Appearance,
  ResourceProfile,
  SearchEngineId,
  SettingsState,
} from '../../../contracts/settings';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import { AboutSection } from './AboutSection';
import { BlockerSection } from './BlockerSection';
import { ClearDataSection } from './ClearDataSection';
import { ClearOnExitSection } from './ClearOnExitSection';
import {
  AppearanceSection,
  DownloadsSection,
  PrivacySection,
  ResourcesSection,
  SearchSection,
  StartupSection,
  UpdatesSection,
} from './PreferenceSections';
import { PermissionDiarySection } from './PermissionDiarySection';
import { ProxySection } from './ProxySection';
import { SecureDnsSection } from './SecureDnsSection';
import { SitePermissionsSection } from './SitePermissionsSection';

export type SettingsActions = {
  onClose: () => void;
  onSetSearchEngine: (id: SearchEngineId) => void;
  onSetAppearance: (appearance: Appearance) => void;
  onSetForceDarkPages: (force: boolean) => void;
  onSetResourceProfile: (profile: ResourceProfile) => void;
  onSetThirdPartyCookies: (block: boolean) => void;
  onSetAskDownloadLocation: (ask: boolean) => void;
  onSetQuarantineExternalLinks: (quarantine: boolean) => void;
  onSetRestoreSession: (restore: boolean) => void;
  onSetAutoUpdate: (enabled: boolean) => void;
  onToggleBlocker: () => void;
  onSetFilterUpdates: (enabled: boolean) => void;
  onRemoveException: (site: string) => void;
  onRevokePermission: (site: string, kind: PermissionKind) => void;
  onOpenLicenses: () => void;
  onOpenTaskManager: () => void;
  onOpenConnections: () => void;
  onOpenTrackers: () => void;
  onRemoveCpuException: (site: string) => void;
  onForgetFingerprinter: (site: string) => void;
  onRemoveVaultSite: (site: string) => void;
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
        <PageHead
          id="settings-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />

        <SearchSection {...props} />
        <AppearanceSection {...props} />
        <ResourcesSection {...props} />
        <PrivacySection {...props} />
        <ClearDataSection />
        <ClearOnExitSection clearOnExit={settings.clearOnExit} />
        <ProxySection proxy={settings.proxy} />
        <SecureDnsSection secureDns={settings.secureDns} />
        <StartupSection {...props} />
        <UpdatesSection {...props} />
        <DownloadsSection {...props} />
        <BlockerSection {...props} />
        <SitePermissionsSection {...props} />
        <PermissionDiarySection />
        <AboutSection {...props} />
      </div>
    </main>
  );
}
