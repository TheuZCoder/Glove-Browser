/** Pedido de uma página para abrir um endereço em outro aplicativo (FEAT-012, RNF-SEG-05). */
export type ExternalProtocolPrompt = {
  id: number;
  /** Site da página que pediu; `null` se ela não tem um (ex.: endereço IP sem domínio). */
  site: string | null;
  /** Esquema sem `:`, como `mailto`. */
  scheme: string;
  url: string;
};

/** Resposta ao pedido `promptId`: abrir no outro aplicativo ou não. */
export type ExternalProtocolAnswerInput = { promptId: number; open: boolean };
