/** Ação do navegador disparada por atalho de teclado. */
export type BrowserCommand =
  | 'focus-address'
  | 'open-tab'
  | 'open-private-window'
  | 'close-active-tab'
  | 'reload'
  | 'go-back'
  | 'go-forward'
  | 'find-in-page'
  | 'next-tab'
  | 'previous-tab'
  | 'move-tab-left'
  | 'move-tab-right'
  | 'reopen-closed-tab'
  | 'open-history'
  | 'toggle-bookmark'
  | 'open-bookmarks'
  | 'open-task-manager'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'toggle-network-cut'
  | 'toggle-mute'
  | 'toggle-presenting'
  | 'open-reader';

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
  /** `none`: sem Ctrl, Cmd nem Alt (o Shift segue a regra de `shift`). */
  modifier: 'primary' | 'alt' | 'none';
  key: string;
  /** Exige Shift. Sem isto, o atalho só vale sem Shift. */
  shift?: true;
  /** Com `primary`, exige Alt (Ctrl+Alt). Sem isto, Ctrl+Alt não casa com o atalho de Ctrl. */
  alt?: true;
  command: BrowserCommand;
};

/** Mapa declarativo de atalhos. `primary` é Ctrl no Windows/Linux e Cmd no macOS. */
export const SHORTCUTS: readonly Shortcut[] = [
  { modifier: 'primary', key: 'l', command: 'focus-address' },
  { modifier: 'primary', key: 't', command: 'open-tab' },
  { modifier: 'primary', key: 't', shift: true, command: 'reopen-closed-tab' },
  { modifier: 'primary', key: 'n', shift: true, command: 'open-private-window' },
  { modifier: 'primary', key: 'w', command: 'close-active-tab' },
  { modifier: 'primary', key: 'r', command: 'reload' },
  { modifier: 'alt', key: 'arrowleft', command: 'go-back' },
  { modifier: 'alt', key: 'arrowright', command: 'go-forward' },
  { modifier: 'primary', key: 'f', command: 'find-in-page' },
  // Alternar e reordenar abas (FEAT-015), com as mesmas teclas dos outros navegadores.
  { modifier: 'primary', key: 'tab', command: 'next-tab' },
  { modifier: 'primary', key: 'tab', shift: true, command: 'previous-tab' },
  { modifier: 'primary', key: 'pagedown', command: 'next-tab' },
  { modifier: 'primary', key: 'pageup', command: 'previous-tab' },
  { modifier: 'primary', key: 'pagedown', shift: true, command: 'move-tab-right' },
  { modifier: 'primary', key: 'pageup', shift: true, command: 'move-tab-left' },
  { modifier: 'primary', key: 'h', command: 'open-history' },
  { modifier: 'primary', key: 'd', command: 'toggle-bookmark' },
  { modifier: 'primary', key: 'o', shift: true, command: 'open-bookmarks' },
  // Gerenciador de tarefas (FEAT-031), a mesma tecla do Chrome.
  { modifier: 'none', key: 'escape', shift: true, command: 'open-task-manager' },
  // Zoom (FEAT-022). O "+" vem com Shift no teclado principal e sem Shift no numérico.
  { modifier: 'primary', key: '=', command: 'zoom-in' },
  { modifier: 'primary', key: '+', command: 'zoom-in' },
  { modifier: 'primary', key: '+', shift: true, command: 'zoom-in' },
  { modifier: 'primary', key: '-', command: 'zoom-out' },
  { modifier: 'primary', key: '0', command: 'zoom-reset' },
  // Cortar a rede da aba (FEAT-054): "X" de cortar; nenhum outro navegador usa a tecla.
  { modifier: 'primary', key: 'x', shift: true, command: 'toggle-network-cut' },
  // Silenciar a aba (FEAT-077): a mesma tecla do Firefox.
  { modifier: 'primary', key: 'm', command: 'toggle-mute' },
  // Modo tela compartilhada (FEAT-061): "P" de apresentar, com Alt para não pegar o Ctrl+Shift+P
  // da janela privada dos outros navegadores.
  { modifier: 'alt', key: 'p', shift: true, command: 'toggle-presenting' },
  // Modo leitura (FEAT-086): a mesma tecla do Firefox no Windows e no Linux.
  { modifier: 'primary', key: 'r', alt: true, command: 'open-reader' },
];

function hasModifier(input: KeyInput, modifier: Shortcut['modifier']): boolean {
  if (modifier === 'none') return !input.control && !input.meta && !input.alt;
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
      (shortcut.shift ?? false) === input.shift &&
      (shortcut.modifier !== 'primary' || (shortcut.alt ?? false) === input.alt),
  );
  return match?.command ?? null;
}
