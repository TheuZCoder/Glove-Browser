/**
 * Mensagens do script de proteção das páginas para o processo principal (FEAT-055). Não são da
 * UI: só o preload das abas (mundo isolado, fora do alcance dos scripts da página) as envia.
 */
export const FORM_SHIELD_CHANNELS = {
  /** Os campos de senha e e-mail da página como estão agora (`FormShieldField[]`). */
  typed: 'glove-form-shield:typed',
  /** O usuário enviou: clicou num botão, apertou Enter ou o formulário foi enviado. */
  submitted: 'glove-form-shield:submitted',
} as const;

export type FormShieldField = { kind: 'password' | 'text'; value: string };

/** Campos enviados por mensagem, no máximo. */
export const MAX_FORM_SHIELD_FIELDS = 8;
/** Tamanho máximo de cada valor; o resto é cortado. */
export const MAX_FORM_SHIELD_VALUE = 512;
