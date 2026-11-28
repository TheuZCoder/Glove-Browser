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
import type { SettingsGroupId } from './settings-catalog';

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

/** O ícone de um grupo, igual na navegação e no título do grupo. */
export function GroupIcon({ group }: { group: SettingsGroupId }) {
  const Icon = GROUP_ICONS[group];
  return <Icon size={16} aria-hidden="true" />;
}

type SettingsNavProps = {
  groups: readonly SettingsGroupId[];
  active: SettingsGroupId | null;
  onGo: (group: SettingsGroupId) => void;
};

/** Navegação lateral (FEAT-081): leva a cada grupo e marca o que está na tela. */
export function SettingsNav({ groups, active, onGo }: SettingsNavProps) {
  return (
    <nav className="settings-nav" aria-label={t.settings.navLabel}>
      <ul>
        {groups.map((group) => (
          <li key={group}>
            <button
              type="button"
              aria-current={group === active ? 'true' : undefined}
              onClick={() => {
                onGo(group);
              }}
            >
              <GroupIcon group={group} />
              {t.settings.groups[group]}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
