/** Sugestão da barra de endereço (FEAT-021, RF-DAT-04). Vem só dos dados deste computador. */
export type AddressSuggestion = {
  url: string;
  title: string;
  source: 'bookmark' | 'history';
};

/** Quantas sugestões aparecem no máximo. */
export const MAX_SUGGESTIONS = 6;
/** Textos maiores não geram sugestões: ninguém digita isso procurando uma página. */
export const MAX_SUGGESTION_QUERY_LENGTH = 200;
