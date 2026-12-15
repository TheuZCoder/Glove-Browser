import type { BlockerState } from '../../../contracts/browser-state';
import type { PermissionKind } from '../../../contracts/permissions';
import type {
  Appearance,
  ResourceProfile,
  SearchEngineId,
  SettingsState,
} from '../../../contracts/settings';
import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import {
  groupsWith,
  SETTINGS_GROUP_IDS,
  SETTINGS_GROUPS,
  type SettingsGroupId,
  type SettingsSectionId,
  sectionsMatching,
} from './settings-catalog';
import { jumpToGroup, jumpToSection } from './settings-jump';
import { SECTION_VIEWS } from './settings-sections';
import { GroupIcon, groupTitleId, sectionBlockId, SettingsNav } from './SettingsNav';
import { SettingsSearch } from './SettingsSearch';
import { useActiveSection } from './use-active-section';

export type SettingsActions = {
  onClose: () => void;
  onSetSearchEngine: (id: SearchEngineId) => void;
  onSetAppearance: (appearance: Appearance) => void;
  onSetForceDarkPages: (force: boolean) => void;
  /** Menos animações nos sites; vale ao reiniciar (FEAT-107). */
  onSetLessMotion: (less: boolean) => void;
  /** O vídeo flutua sozinho ao sair da aba ou minimizar (FEAT-125). */
  onSetAutoMiniPlayer: (auto: boolean) => void;
  /** Barra de favoritos em todas as janelas (FEAT-162). */
  onSetBookmarksBar: (shown: boolean) => void;
  onSetResourceProfile: (profile: ResourceProfile) => void;
  /** Na bateria, o Equilíbrio usa as regras do Economia (FEAT-080). */
  onSetBatterySaver: (saver: boolean) => void;
  onSetThirdPartyCookies: (block: boolean) => void;
  onSetAskDownloadLocation: (ask: boolean) => void;
  onSetQuarantineExternalLinks: (quarantine: boolean) => void;
  /** Corretor ortográfico do sistema (FEAT-099). */
  onSetSpellcheck: (enabled: boolean) => void;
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
  onRemoveScriptsOffSite: (site: string) => void;
};

export type SettingsPageProps = SettingsActions & {
  settings: SettingsState;
  blocker: BlockerState;
  /**
   * Abre já nesta seção (Ctrl+Shift+Delete leva a "Limpar dados", FEAT-161). Um objeto novo a
   * cada pedido; `null` abre no topo.
   */
  openAt?: { section: SettingsSectionId } | null;
};

/**
 * Página de configurações (FEAT-008, RF-DAT-05). Desenhada pela UI por cima da área da
 * página, como os painéis (BUG-001). Toda mudança vale na hora, exceto cookies de terceiros.
 * Seções em grupos, com navegação lateral e busca (FEAT-081); a navegação leva também a cada
 * seção (FEAT-083). Seções fora da busca ficam `hidden`, não desmontadas, para um formulário
 * meio preenchido não se perder.
 */
export function SettingsPage(props: SettingsPageProps) {
  const text = t.settings;
  const scroller = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useActiveSection(scroller);
  const matches = sectionsMatching(query);
  const groups = groupsWith(matches);
  const { openAt = null } = props;

  // Uma busca que esconde a seção pedida sai antes de rolar até ela (ajuste no render, sem efeito).
  const [handledOpenAt, setHandledOpenAt] = useState(openAt);
  if (openAt !== handledOpenAt) {
    setHandledOpenAt(openAt);
    if (openAt && !matches.has(openAt.section)) setQuery('');
  }
  useEffect(() => {
    if (!openAt) return;
    jumpToSection(openAt.section);
    setActive(openAt.section);
  }, [openAt, setActive]);

  useEscape(props.onClose);

  const goToGroup = (group: SettingsGroupId) => {
    jumpToGroup(group);
    setActive(SETTINGS_GROUPS[group].find((section) => matches.has(section)) ?? null);
  };
  const goToSection = (section: SettingsSectionId) => {
    jumpToSection(section);
    setActive(section);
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
        <SettingsNav
          groups={groups}
          visible={matches}
          active={active}
          searching={query.trim() !== ''}
          onGoToGroup={goToGroup}
          onGoToSection={goToSection}
        />
        <div className="preferences-sections">
          {groups.length === 0 && (
            <p className="settings-no-results">{text.noResults(query.trim())}</p>
          )}
          {SETTINGS_GROUP_IDS.map((group) => (
            <div key={group} className="settings-group" hidden={!groups.includes(group)}>
              <h2 id={groupTitleId(group)} tabIndex={-1}>
                <GroupIcon group={group} />
                {text.groups[group]}
              </h2>
              {SETTINGS_GROUPS[group].map((section) => (
                <div
                  key={section}
                  id={sectionBlockId(section)}
                  className="settings-section-block"
                  data-section={section}
                  hidden={!matches.has(section)}
                >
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
