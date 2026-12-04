/**
 * FEAT-114: o script das abas pergunta, no começo de cada documento principal, se a aba acabou
 * de trocar de site. Síncrono, porque a resposta tem de chegar antes dos scripts da página.
 * Só o preload das abas (mundo isolado) envia; a resposta é `true` para apagar o nome.
 */
export const WINDOW_NAME_CHANNELS = {
  start: 'glove-window-name:start',
} as const;
