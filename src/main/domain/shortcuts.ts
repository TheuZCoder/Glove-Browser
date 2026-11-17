/** Ação do navegador disparada por atalho de teclado. */
export type BrowserCommand =
  | 'focus-address'
  | 'open-tab'
  | 'open-private-window'
  | 'close-active-tab'
  | 'reload'
  | 'go-back'
  | 'go-forward'
  | 'find-in-page';

/** Subconjunto de `Electron.Input` de que a regra precisa; mantém o domínio sem Electron. */
export type KeyInput = {
  type: string;
  key: string;
  control: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
};

type Shortcut = {
  modifier: 'primary' | 'alt';
  key: string;
  /** Exige Shift. Sem isto, o atalho só vale sem Shift. */
  shift?: true;
  command: BrowserCommand;
};

/** Mapa declarativo de atalhos. `primary` é Ctrl no Windows/Linux e Cmd no macOS. */
export const SHORTCUTS: readonly Shortcut[] = [
  { modifier: 'primary', key: 'l', command: 'focus-address' },
  { modifier: 'primary', key: 't', command: 'open-tab' },
  { modifier: 'primary', key: 'n', shift: true, command: 'open-private-window' },
  { modifier: 'primary', key: 'w', command: 'close-active-tab' },
  { modifier: 'primary', key: 'r', command: 'reload' },
  { modifier: 'alt', key: 'arrowleft', command: 'go-back' },
  { modifier: 'alt', key: 'arrowright', command: 'go-forward' },
  { modifier: 'primary', key: 'f', command: 'find-in-page' },
];

function hasModifier(input: KeyInput, modifier: Shortcut['modifier']): boolean {
  return modifier === 'primary' ? input.control || input.meta : input.alt;
}

/** Retorna o comando do atalho pressionado, ou `null` se a tecla não for um atalho do Glove. */
export function commandForKey(input: KeyInput): BrowserCommand | null {
  if (input.type !== 'keyDown') return null;
  const key = input.key.toLowerCase();
  const match = SHORTCUTS.find(
    (shortcut) =>
      shortcut.key === key &&
      hasModifier(input, shortcut.modifier) &&
      (shortcut.shift ?? false) === input.shift,
  );
  return match?.command ?? null;
}
