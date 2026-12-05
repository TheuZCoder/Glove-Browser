/**
 * Mensagens entre o processo principal e o script das abas sobre os incorporados que só carregam
 * ao clicar (FEAT-121). Não são da UI: só o preload das abas (mundo isolado) as recebe e envia.
 */
export const EMBED_CHANNELS = {
  /** Principal → página: o quadro deste endereço foi parado (`BlockedEmbed`). */
  blocked: 'glove-embeds:blocked',
  /** Página → principal: o usuário clicou para carregar este endereço, uma vez. */
  load: 'glove-embeds:load',
} as const;

export type BlockedEmbed = {
  url: string;
  /** "Carregar vídeo do YouTube". */
  label: string;
  /** "YouTube": quem só fica sabendo da visita se o usuário carregar. */
  service: string;
};

/** Endereço mais longo que a página pode pedir para carregar. */
export const MAX_EMBED_URL = 4096;
