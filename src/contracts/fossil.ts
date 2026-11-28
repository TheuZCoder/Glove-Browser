/**
 * Cópia leve de uma aba suspensa, para ler sem recarregar (FEAT-052). Só existe na memória do
 * processo principal, enquanto a aba está suspensa.
 *
 * Guarda o texto, não uma foto: o Chromium não desenha uma aba que está fora da janela, então
 * no fundo não há imagem para capturar, e fotografar a cada troca de aba gastaria CPU à toa.
 */
export type TabFossil = {
  title: string;
  /** Texto da página, cortado em `MAX_FOSSIL_TEXT_LENGTH`. */
  text: string;
  /**
   * Modo leitura (FEAT-086): o artigo da página em blocos, lido antes de a página sair da
   * memória. Só texto: nada de imagem ou link que a UI teria de buscar na rede.
   */
  article?: readonly ArticleBlock[];
};

/** Um bloco do artigo no modo leitura. */
export type ArticleBlock = {
  kind: 'heading' | 'paragraph' | 'quote' | 'item' | 'code';
  text: string;
};

/** Blocos guardados por artigo; o texto todo continua limitado por `MAX_FOSSIL_TEXT_LENGTH`. */
export const MAX_ARTICLE_BLOCKS = 2_000;

/** Texto guardado por aba: um artigo longo cabe; um despejo de dados não pesa na memória. */
export const MAX_FOSSIL_TEXT_LENGTH = 100_000;
