import type { LookalikeHost } from './browser-state';

/**
 * O domínio da sugestão imita outro com letras de outro alfabeto (FEAT-100 §5.2); ausente quando
 * não imita. A página falsa visitada uma vez volta pelas sugestões com o título da verdadeira.
 */
type SuggestedPage = {
  url: string;
  title: string;
  lookalike?: LookalikeHost;
  /**
   * O domínio desta página que completa o texto digitado (`git` → `github.com`, FEAT-154). Vem
   * só na primeira sugestão que serve, e nunca numa disfarçada: a barra o mostra com o resto
   * selecionado.
   */
  completion?: string;
};

/** Sugestão da barra de endereço (FEAT-021, RF-DAT-04). Vem só dos dados deste computador. */
export type AddressSuggestion =
  | (SuggestedPage & { source: 'bookmark' | 'history' })
  /** O site já está aberto nesta janela: Enter vai para a aba, sem abrir outra (FEAT-088). */
  | (SuggestedPage & { source: 'tab'; tabId: number })
  /** O texto é um atalho de busca (`w gato`, FEAT-117): `title` é o termo, `name` o site. */
  | { url: string; title: string; source: 'shortcut'; name: string };

/** Quantas sugestões aparecem no máximo. */
export const MAX_SUGGESTIONS = 6;
/** Quantas abas abertas aparecem no topo, no máximo (FEAT-088). */
export const MAX_TAB_SUGGESTIONS = 2;
/** Textos maiores não geram sugestões: ninguém digita isso procurando uma página. */
export const MAX_SUGGESTION_QUERY_LENGTH = 200;
