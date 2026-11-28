import type { BlockerState } from '../../../contracts/browser-state';
import type { PermissionKind } from '../../../contracts/permissions';
import type {
  Appearance,
  ResourceProfile,
  SearchEngineId,
  SettingsState,
} from '../../../contracts/settings';
import { useRef, useState } from 'react';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import {
  groupsWith,
  SETTINGS_GROUP_IDS,
  SETTINGS_GROUPS,
  type SettingsGroupId,
  sectionsMatching,
} from './settings-catalog';
import { SECTION_VIEWS } from './settings-sections';
import { GroupIcon, groupTitleId, SettingsNav } from './SettingsNav';
import { SettingsSearch } from './SettingsSearch';
import { useActiveGroup } from './use-active-group';

export type SettingsActions = {
  onClose: () => void;
  onSetSearchEngine: (id: SearchEngineId) => void;
  onSetAppearance: (appearance: Appearance) => void;
  onSetForceDarkPages: (force: boolean) => void;
  onSetResourceProfile: (profile: ResourceProfile) => void;
  /** Na bateria, o Equilíbrio usa as regras do Economia (FEAT-080). */
  onSetBatterySaver: (saver: boolean) => void;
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

export type SettingsPageProps = SettingsActions & {
  settings: SettingsState;
  blocker: BlockerState;
};

/**
 * Página de configurações (FEAT-008, RF-DAT-05). Desenhada pela UI por cima da área da
 * página, como os painéis (BUG-001). Toda mudança vale na hora, exceto cookies de terceiros.
 * Seções em grupos, com navegação lateral e busca (FEAT-081). Seções fora da busca ficam
 * `hidden`, não desmontadas, para um formulário meio preenchido não se perder.
 */
export function SettingsPage(props: SettingsPageProps) {
  const text = t.settings;
  const scroller = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useActiveGroup(scroller);
  const matches = sectionsMatching(query);
  const groups = groupsWith(matches);

  useEscape(props.onClose);

  const goTo = (group: SettingsGroupId) => {
    const title = document.getElementById(groupTitleId(group));
    title?.scrollIntoView({ block: 'start' });
    title?.focus({ preventScroll: true });
    setActive(group);
  };

  return (
    <main
      ref={scroller}
      className="settings-page preferences-page"
      aria-labelledby="settings-title"
    >
      <div className="preferences-top">
        <PageHead
          id="settings-title"
          title={text.title}
          closeLabel={text.close}
          onClose={props.onClose}
        />
        <p className="preferences-subtitle">{text.subtitle}</p>
        <SettingsSearch query={query} found={matches.size} onChange={setQuery} />
      </div>
      <div className="preferences-body">
        <SettingsNav groups={groups} active={active} onGo={goTo} />
        <div className="preferences-sections">
          {groups.length === 0 && (
            <p className="settings-no-results">{text.noResults(query.trim())}</p>
          )}
          {SETTINGS_GROUP_IDS.map((group) => (
            <div
              key={group}
              className="settings-group"
              data-group={group}
              hidden={!groups.includes(group)}
            >
              <h2 id={groupTitleId(group)} tabIndex={-1}>
                <GroupIcon group={group} />
                {text.groups[group]}
              </h2>
              {SETTINGS_GROUPS[group].map((section) => (
                <div key={section} hidden={!matches.has(section)}>
                  {SECTION_VIEWS[section](props)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
