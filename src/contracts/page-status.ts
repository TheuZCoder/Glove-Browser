/**
 * O que o Glove está fazendo com a página da aba agora, além do bloqueador (Fase 8). Cada
 * campo é de uma feature; a UI mostra um aviso para cada um ligado.
 */
export type PageStatus = {
  /** A página passou do orçamento de CPU e está mais lenta de propósito (FEAT-053). */
  cpuLimited: boolean;
  /** O usuário cortou a rede da aba: nenhum pedido novo sai da página (FEAT-054). */
  networkCut: boolean;
  /** A aba veio de um link de outro aplicativo e está em quarentena (FEAT-058). */
  quarantined: boolean;
  /** Pedidos de vídeo, áudio e fontes parados porque a página passou do peso; `null` se não passou (FEAT-059). */
  dietTrimmed: number | null;
  /** O site da aba está em modo cofre (FEAT-060). */
  vault: boolean;
  /** O JavaScript do site da aba está desligado (FEAT-093). */
  scriptsOff: boolean;
};

/** O que vem de fora do `TabManager`, por conteúdo web. */
export type ExternalPageStatus = Pick<PageStatus, 'cpuLimited' | 'dietTrimmed'>;

export const NO_PAGE_STATUS: PageStatus = {
  cpuLimited: false,
  networkCut: false,
  quarantined: false,
  dietTrimmed: null,
  vault: false,
  scriptsOff: false,
};
