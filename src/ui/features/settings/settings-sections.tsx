import type { ReactNode } from 'react';
import { AboutSection } from './AboutSection';
import { BackupSection } from './BackupSection';
import { BlockerSection } from './BlockerSection';
import { ClearDataSection } from './ClearDataSection';
import { ClearOnExitSection } from './ClearOnExitSection';
import { KeyboardShortcutsSection } from './KeyboardShortcutsSection';
import { PermissionDiarySection } from './PermissionDiarySection';
import {
  AppearanceSection,
  DownloadsSection,
  PrivacySection,
  ResourcesSection,
  SearchSection,
  StartupSection,
  UpdatesSection,
  VideoSection,
} from './PreferenceSections';
import { ProxySection } from './ProxySection';
import { SearchShortcutsSection } from './SearchShortcutsSection';
import { SecureDnsSection } from './SecureDnsSection';
import type { SettingsSectionId } from './settings-catalog';
import type { SettingsPageProps } from './SettingsPage';
import { SitePermissionsSection } from './SitePermissionsSection';
import { SyncSection } from './SyncSection';
import { UdpSitesSection } from './UdpSitesSection';
import { VirtualGamepadSection } from './VirtualGamepadSection';

/** O componente de cada seção do catálogo (FEAT-081); a ordem e os grupos vêm do catálogo. */
export const SECTION_VIEWS: Readonly<
  Record<SettingsSectionId, (props: SettingsPageProps) => ReactNode>
> = {
  search: (props) => (
    <SearchSection {...props}>
      <SearchShortcutsSection shortcuts={props.settings.searchShortcuts} />
    </SearchSection>
  ),
  appearance: (props) => <AppearanceSection {...props} />,
  video: (props) => <VideoSection {...props} />,
  startup: (props) => <StartupSection {...props} />,
  downloads: (props) => <DownloadsSection {...props} />,
  keyboardShortcuts: () => <KeyboardShortcutsSection />,
  virtualGamepad: ({ settings }) => <VirtualGamepadSection settings={settings} />,
  backup: () => <BackupSection />,
  sync: () => <SyncSection />,
  privacy: (props) => <PrivacySection {...props} />,
  clearData: () => <ClearDataSection />,
  clearOnExit: ({ settings }) => (
    <ClearOnExitSection
      clearOnExit={settings.clearOnExit}
      forgetSitesAfter={settings.forgetSitesAfter}
    />
  ),
  permissions: (props) => <SitePermissionsSection {...props} />,
  diary: () => <PermissionDiarySection />,
  blocker: (props) => <BlockerSection {...props} />,
  proxy: ({ settings }) => <ProxySection proxy={settings.proxy} />,
  udpSites: ({ settings }) => <UdpSitesSection sites={settings.udpSites} />,
  secureDns: ({ settings }) => <SecureDnsSection secureDns={settings.secureDns} />,
  resources: (props) => <ResourcesSection {...props} />,
  updates: (props) => <UpdatesSection {...props} />,
  about: (props) => <AboutSection {...props} />,
};
