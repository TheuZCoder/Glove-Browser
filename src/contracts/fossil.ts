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
};

/** Texto guardado por aba: um artigo longo cabe; um despejo de dados não pesa na memória. */
export const MAX_FOSSIL_TEXT_LENGTH = 100_000;
