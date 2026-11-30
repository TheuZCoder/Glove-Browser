/**
 * Modo mini (FEAT-125): o vídeo da aba numa janelinha flutuante, sempre por cima, pelo
 * picture-in-picture do Chromium. `none`: nenhum vídeo tocando; `available`: um vídeo tocando,
 * que pode flutuar; `open`: o vídeo já está flutuando.
 */
export const MINI_PLAYER_STATES = ['none', 'available', 'open'] as const;
export type MiniPlayerState = (typeof MINI_PLAYER_STATES)[number];

/**
 * Aviso do script das abas ao processo principal: um vídeo da página entrou ou saiu do modo mini
 * por conta própria (botão do site, botão "voltar para a aba"). Sem conteúdo: o principal confere.
 */
export const MINI_PLAYER_CHANNEL = 'glove-mini-player:changed';
