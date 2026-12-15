import {
  SHORTCUTS,
  type BrowserCommand,
  type KeyboardShortcut,
} from '../../contracts/keyboard-shortcuts';

export type { BrowserCommand };

/** Subconjunto de `Electron.Input` de que a regra precisa; mantém o domínio sem Electron. */
export type KeyInput = {
  type: string;
  key: string;
  control: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
};

function hasModifier(input: KeyInput, modifier: KeyboardShortcut['modifier']): boolean {
  if (modifier === 'none') return !input.control && !input.meta && !input.alt;
  if (modifier === 'alt') return input.alt && !input.control && !input.meta;
  return input.control || input.meta;
}

/** Retorna o comando do atalho pressionado, ou `null` se a tecla não for um atalho do Glove. */
export function commandForKey(input: KeyInput): BrowserCommand | null {
  if (input.type !== 'keyDown') return null;
  const key = input.key.toLowerCase();
  const match = SHORTCUTS.find(
    (shortcut) =>
      shortcut.key === key &&
      hasModifier(input, shortcut.modifier) &&
      (shortcut.shift ?? false) === input.shift &&
      (shortcut.modifier !== 'primary' || (shortcut.alt ?? false) === input.alt),
  );
  return match?.command ?? null;
}
