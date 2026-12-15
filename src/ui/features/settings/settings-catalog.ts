import { t } from '../../i18n';

/** Os grupos da página de configurações, na ordem da navegação lateral (FEAT-081). */
export const SETTINGS_GROUP_IDS = [
  'general',
  'privacy',
  'blocker',
  'network',
  'performance',
  'about',
] as const;
export type SettingsGroupId = (typeof SETTINGS_GROUP_IDS)[number];

/** Cada seção é uma chave de `t.settings` com `title`, e mora em um grupo só. */
export type SettingsSectionId =
  | 'search'
  | 'appearance'
  | 'video'
  | 'startup'
  | 'downloads'
  | 'keyboardShortcuts'
  | 'virtualGamepad'
  | 'backup'
  | 'sync'
  | 'privacy'
  | 'clearData'
  | 'clearOnExit'
  | 'permissions'
  | 'diary'
  | 'blocker'
  | 'proxy'
  | 'udpSites'
  | 'secureDns'
  | 'resources'
  | 'updates'
  | 'about';

export const SETTINGS_GROUPS: Readonly<Record<SettingsGroupId, readonly SettingsSectionId[]>> = {
  general: [
    'search',
    'appearance',
    'video',
    'startup',
    'downloads',
    'keyboardShortcuts',
    'virtualGamepad',
    'backup',
    'sync',
  ],
  privacy: ['privacy', 'clearData', 'clearOnExit', 'permissions', 'diary'],
  blocker: ['blocker'],
  network: ['proxy', 'udpSites', 'secureDns'],
  performance: ['resources'],
  about: ['updates', 'about'],
};

/** Todas as seções, na ordem em que aparecem na página. */
export const SETTINGS_SECTION_IDS: readonly SettingsSectionId[] = SETTINGS_GROUP_IDS.flatMap(
  (group) => SETTINGS_GROUPS[group],
);

/** Sem acento, sem caixa e sem espaço nas pontas: "Próxy " e "proxy" são a mesma busca. */
export function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
}

/** O texto em que a busca procura: o título da seção e as palavras-chave dela. */
export function searchTextOf(section: SettingsSectionId): string {
  return normalizeForSearch(`${t.settings[section].title} ${t.settings.keywords[section]}`);
}

/**
 * As seções que têm todas as palavras da busca, em qualquer ordem. Busca vazia mostra todas.
 * `textOf` existe para os testes; a página usa os textos de `t.settings`.
 */
export function sectionsMatching(
  query: string,
  textOf: (section: SettingsSectionId) => string = searchTextOf,
): ReadonlySet<SettingsSectionId> {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  return new Set(
    SETTINGS_SECTION_IDS.filter((section) => {
      const text = textOf(section);
      return words.every((word) => text.includes(word));
    }),
  );
}

/** Os grupos que ainda têm alguma seção visível, na ordem da navegação. */
export function groupsWith(sections: ReadonlySet<SettingsSectionId>): SettingsGroupId[] {
  return SETTINGS_GROUP_IDS.filter((group) =>
    SETTINGS_GROUPS[group].some((section) => sections.has(section)),
  );
}

/** O grupo em que uma seção mora. */
export function groupOf(section: SettingsSectionId): SettingsGroupId {
  const group = SETTINGS_GROUP_IDS.find((candidate) =>
    SETTINGS_GROUPS[candidate].includes(section),
  );
  if (!group) throw new Error(`Seção sem grupo no catálogo: ${section}`);
  return group;
}

/**
 * As seções que a navegação lateral lista abaixo de um grupo (FEAT-083). Abre o grupo em que o
 * usuário está e, durante a busca, todos; grupo com uma seção só não repete o próprio nome.
 */
export function navSectionsOf(
  group: SettingsGroupId,
  visible: ReadonlySet<SettingsSectionId>,
  expanded: boolean,
): SettingsSectionId[] {
  if (!expanded) return [];
  const sections = SETTINGS_GROUPS[group].filter((section) => visible.has(section));
  return sections.length > 1 ? sections : [];
}
