import type { KeyboardEvent } from 'react';
import {
  Gauge,
  Globe,
  Info,
  type LucideIcon,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { t } from '../../i18n';
import {
  groupOf,
  navSectionsOf,
  type SettingsGroupId,
  type SettingsSectionId,
} from './settings-catalog';
import { nextRadioIndex } from './radio-keys';

const GROUP_ICONS: Readonly<Record<SettingsGroupId, LucideIcon>> = {
  general: SlidersHorizontal,
  privacy: ShieldCheck,
  blocker: ShieldBan,
  network: Globe,
  performance: Gauge,
  about: Info,
};

/** O `id` do título de um grupo, alvo da navegação lateral. */
export const groupTitleId = (group: SettingsGroupId) => `settings-group-${group}`;

/** O `id` do bloco de uma seção, alvo da navegação lateral (FEAT-083). */
export const sectionBlockId = (section: SettingsSectionId) => `settings-section-${section}`;

/** O ícone de um grupo, igual na navegação e no título do grupo. */
export function GroupIcon({ group }: { group: SettingsGroupId }) {
  const Icon = GROUP_ICONS[group];
  return <Icon size={16} aria-hidden="true" />;
}

type SettingsNavProps = {
  groups: readonly SettingsGroupId[];
  /** As seções que a busca deixou à vista. */
  visible: ReadonlySet<SettingsSectionId>;
  /** A seção que o usuário está lendo. */
  active: SettingsSectionId | null;
  /** Com busca, todos os grupos mostram as seções achadas. */
  searching: boolean;
  onGoToGroup: (group: SettingsGroupId) => void;
  onGoToSection: (section: SettingsSectionId) => void;
};

/**
 * Navegação lateral: leva a cada grupo (FEAT-081) e a cada seção (FEAT-083), e marca onde o
 * usuário está. Setas, Home e End andam entre os itens, além do Tab.
 */
export function SettingsNav(props: SettingsNavProps) {
  const activeGroup = props.active ? groupOf(props.active) : null;
  return (
    <nav className="settings-nav" aria-label={t.settings.navLabel} onKeyDown={moveFocus}>
      <ul>
        {props.groups.map((group) => {
          const sections = navSectionsOf(
            group,
            props.visible,
            props.searching || group === activeGroup,
          );
          return (
            <li key={group}>
              <button
                type="button"
                className="settings-nav-group"
                aria-current={group === activeGroup ? 'true' : undefined}
                onClick={() => {
                  props.onGoToGroup(group);
                }}
              >
                <GroupIcon group={group} />
                {t.settings.groups[group]}
              </button>
              {sections.length > 0 && (
                <ul className="settings-nav-sections">
                  {sections.map((section) => (
                    <li key={section}>
                      <button
                        type="button"
                        aria-current={section === props.active ? 'location' : undefined}
                        onClick={() => {
                          props.onGoToSection(section);
                        }}
                      >
                        {t.settings[section].title}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('button')];
  const current = items.findIndex((item) => item === document.activeElement);
  const next = nextRadioIndex(event.key, current, items.length);
  const target = next === null ? undefined : items[next];
  if (!target) return;
  event.preventDefault();
  target.focus();
}
