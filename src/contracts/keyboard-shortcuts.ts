/*
 * Os atalhos de teclado do Glove. Moram em `contracts` porque o principal os usa para executar
 * cada comando e a página de configurações os lista para o usuário achar (FEAT-146): uma tabela
 * só, para a lista nunca mostrar uma tecla que não funciona.
 */

/** Ação do navegador disparada por atalho de teclado. */
export type BrowserCommand =
  | 'focus-address'
  | 'open-tab'
  | 'open-window'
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
  | 'save-tabs'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'toggle-network-cut'
  | 'toggle-mute'
  | 'toggle-mini-player'
  | 'toggle-presenting'
  | 'toggle-game-mode'
  | 'open-reader'
  | 'reload-ignoring-cache'
  | 'stop-loading'
  | 'toggle-fullscreen'
  | 'select-tab-1'
  | 'select-tab-2'
  | 'select-tab-3'
  | 'select-tab-4'
  | 'select-tab-5'
  | 'select-tab-6'
  | 'select-tab-7'
  | 'select-tab-8'
  | 'select-last-tab'
  | 'print-page'
  | 'save-page'
  | 'capture-page'
  | 'open-tab-search'
  | 'open-downloads'
  | 'open-clear-data'
  | 'toggle-bookmarks-bar';

export type KeyboardShortcut = {
  /**
   * `none`: sem Ctrl, Cmd nem Alt; `alt`: Alt sem Ctrl nem Cmd, para o AltGr (Ctrl+Alt) seguir
   * escrevendo. O Shift segue a regra de `shift`.
   */
  modifier: 'primary' | 'alt' | 'none';
  key: string;
  /** Exige Shift. Sem isto, o atalho só vale sem Shift. */
  shift?: true;
  /** Com `primary`, exige Alt (Ctrl+Alt). Sem isto, Ctrl+Alt não casa com o atalho de Ctrl. */
  alt?: true;
  command: BrowserCommand;
};

/** Mapa declarativo de atalhos. `primary` é Ctrl no Windows/Linux e Cmd no macOS. */
export const SHORTCUTS: readonly KeyboardShortcut[] = [
  { modifier: 'primary', key: 'l', command: 'focus-address' },
  // Alt+D e F6 levam à barra como no Chrome, Edge e Firefox: a mão já sabe (FEAT-161).
  { modifier: 'alt', key: 'd', command: 'focus-address' },
  { modifier: 'none', key: 'f6', command: 'focus-address' },
  { modifier: 'primary', key: 't', command: 'open-tab' },
  { modifier: 'primary', key: 't', shift: true, command: 'reopen-closed-tab' },
  // Janela normal nova (FEAT-148): até então só a privada tinha atalho.
  { modifier: 'primary', key: 'n', command: 'open-window' },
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
  // Guardar as abas da janela numa lista (FEAT-120): "G" de guardar; livre nos outros também.
  { modifier: 'primary', key: 'g', shift: true, command: 'save-tabs' },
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
  // Modo mini (FEAT-125): "M" de mini, ao lado do silenciar.
  { modifier: 'primary', key: 'm', shift: true, command: 'toggle-mini-player' },
  // Modo tela compartilhada (FEAT-061): "P" de apresentar, com Alt para não pegar o Ctrl+Shift+P
  // da janela privada dos outros navegadores.
  { modifier: 'alt', key: 'p', shift: true, command: 'toggle-presenting' },
  // Modo jogo (FEAT-151): "G" de game, ao lado do modo tela compartilhada.
  { modifier: 'alt', key: 'g', shift: true, command: 'toggle-game-mode' },
  // Modo leitura (FEAT-086): a mesma tecla do Firefox no Windows e no Linux.
  { modifier: 'primary', key: 'r', alt: true, command: 'open-reader' },
  // FEAT-087: as teclas que todo navegador tem.
  { modifier: 'primary', key: 'r', shift: true, command: 'reload-ignoring-cache' },
  { modifier: 'none', key: 'f5', command: 'reload' },
  { modifier: 'primary', key: 'f5', command: 'reload-ignoring-cache' },
  { modifier: 'none', key: 'f5', shift: true, command: 'reload-ignoring-cache' },
  // Só para o carregamento: com a página parada, o Esc segue para ela (fecha diálogos etc.).
  { modifier: 'none', key: 'escape', command: 'stop-loading' },
  { modifier: 'none', key: 'f11', command: 'toggle-fullscreen' },
  ...(['1', '2', '3', '4', '5', '6', '7', '8'] as const).map((digit): KeyboardShortcut => ({
    modifier: 'primary',
    key: digit,
    command: `select-tab-${digit}`,
  })),
  { modifier: 'primary', key: '9', command: 'select-last-tab' },
  // Imprimir e salvar a página (FEAT-091).
  { modifier: 'primary', key: 'p', command: 'print-page' },
  { modifier: 'primary', key: 's', command: 'save-page' },
  // Capturar a área visível da página (FEAT-110), como no Firefox.
  { modifier: 'primary', key: 's', shift: true, command: 'capture-page' },
  // Buscar nas abas abertas (FEAT-106): "A" de abas, a mesma tecla do Chrome.
  { modifier: 'primary', key: 'a', shift: true, command: 'open-tab-search' },
  { modifier: 'primary', key: 'j', command: 'open-downloads' },
  { modifier: 'primary', key: 'delete', shift: true, command: 'open-clear-data' },
  // Barra de favoritos (FEAT-162): a mesma tecla do Chrome, do Edge e do Firefox.
  { modifier: 'primary', key: 'b', shift: true, command: 'toggle-bookmarks-bar' },
];
