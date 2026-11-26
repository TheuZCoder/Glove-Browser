/**
 * O que o Glove está fazendo com a página da aba agora, além do bloqueador (Fase 8). Cada
 * campo é de uma feature; a UI mostra um aviso para cada um ligado.
 */
export type PageStatus = {
  /** A página passou do orçamento de CPU e está mais lenta de propósito (FEAT-053). */
  cpuLimited: boolean;
};

export const NO_PAGE_STATUS: PageStatus = { cpuLimited: false };
