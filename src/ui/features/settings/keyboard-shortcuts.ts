import {
  SHORTCUTS,
  type BrowserCommand,
  type KeyboardShortcut,
} from '../../../contracts/keyboard-shortcuts';

/** Ctrl+1 a Ctrl+8 viram uma linha só na lista; o resto tem uma linha por comando. */
type SelectTabCommand = Extract<BrowserCommand, `select-tab-${number}`>;
export type ShortcutLabelId = Exclude<BrowserCommand, SelectTabCommand> | 'select-tab-range';

export type ShortcutRow = {
  label: ShortcutLabelId;
  commands: readonly BrowserCommand[];
  /** Mostra só a primeira e a última tecla ("Ctrl+1 a Ctrl+8"). */
  range?: true;
};

export const SHORTCUT_GROUP_IDS = ['tabs', 'navigation', 'page', 'windows'] as const;
export type ShortcutGroupId = (typeof SHORTCUT_GROUP_IDS)[number];

const SELECT_TAB_COMMANDS: readonly SelectTabCommand[] = [
  'select-tab-1',
  'select-tab-2',
  'select-tab-3',
  'select-tab-4',
  'select-tab-5',
  'select-tab-6',
  'select-tab-7',
  'select-tab-8',
];

const single = (command: Exclude<BrowserCommand, SelectTabCommand>): ShortcutRow => ({
  label: command,
  commands: [command],
});

/**
 * Como a página de configurações agrupa os atalhos (FEAT-146). Todo comando de `SHORTCUTS`
 * precisa estar aqui: o teste falha se um atalho novo ficar fora da lista.
 */
export const SHORTCUT_GROUPS: Readonly<Record<ShortcutGroupId, readonly ShortcutRow[]>> = {
  tabs: [
    single('open-tab'),
    single('close-active-tab'),
    single('reopen-closed-tab'),
    single('next-tab'),
    single('previous-tab'),
    { label: 'select-tab-range', commands: SELECT_TAB_COMMANDS, range: true },
    single('select-last-tab'),
    single('move-tab-left'),
    single('move-tab-right'),
    single('open-tab-search'),
    single('save-tabs'),
    single('toggle-mute'),
    single('toggle-network-cut'),
  ],
  navigation: [
    single('focus-address'),
    single('go-back'),
    single('go-forward'),
    single('reload'),
    single('reload-ignoring-cache'),
    single('stop-loading'),
  ],
  page: [
    single('find-in-page'),
    single('toggle-bookmark'),
    single('zoom-in'),
    single('zoom-out'),
    single('zoom-reset'),
    single('open-reader'),
    single('print-page'),
    single('save-page'),
    single('capture-page'),
  ],
  windows: [
    single('open-window'),
    single('open-private-window'),
    single('open-history'),
    single('open-bookmarks'),
    single('open-downloads'),
    single('open-clear-data'),
    single('toggle-bookmarks-bar'),
    single('open-task-manager'),
    single('toggle-mini-player'),
    single('toggle-presenting'),
    single('toggle-game-mode'),
    single('toggle-fullscreen'),
  ],
};

const KEY_NAMES: Readonly<Record<string, string>> = {
  arrowleft: '←',
  arrowright: '→',
  pagedown: 'PgDn',
  pageup: 'PgUp',
  escape: 'Esc',
  tab: 'Tab',
  delete: 'Delete',
};

/** A tecla como está impressa no teclado: "T", "F5", "Esc", "←". */
function keyName(key: string): string {
  return KEY_NAMES[key] ?? key.toUpperCase();
}

/**
 * "Ctrl+Shift+T". O "+" do teclado principal já exige Shift, então "Ctrl+Shift++" e "Ctrl++"
 * aparecem como uma tecla só. `primary` é Ctrl: o Glove ainda não sai para macOS (D-03).
 */
export function formatShortcut(shortcut: KeyboardShortcut): string {
  const parts: string[] = [];
  if (shortcut.modifier === 'primary') parts.push('Ctrl');
  if (shortcut.modifier === 'alt' || shortcut.alt) parts.push('Alt');
  if (shortcut.shift && shortcut.key !== '+') parts.push('Shift');
  parts.push(keyName(shortcut.key));
  return parts.join('+');
}

/** As teclas de uma linha, sem repetir, na ordem da tabela de atalhos. */
export function keysOf(
  row: ShortcutRow,
  shortcuts: readonly KeyboardShortcut[] = SHORTCUTS,
): string[] {
  const keys = shortcuts
    .filter((shortcut) => row.commands.includes(shortcut.command))
    .map(formatShortcut);
  const unique = [...new Set(keys)];
  if (!row.range || unique.length < 2) return unique;
  return [unique[0] ?? '', unique.at(-1) ?? ''];
}

/** Comandos com atalho que a lista não mostra; precisa ser vazio. */
export function commandsMissingFromList(
  shortcuts: readonly KeyboardShortcut[] = SHORTCUTS,
): BrowserCommand[] {
  const listed = new Set(
    SHORTCUT_GROUP_IDS.flatMap((group) => SHORTCUT_GROUPS[group].flatMap((row) => row.commands)),
  );
  return [...new Set(shortcuts.map((shortcut) => shortcut.command))].filter(
    (command) => !listed.has(command),
  );
}
