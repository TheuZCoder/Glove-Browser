/** Situação do processo `tor` que serve as janelas Tor (FEAT-035). */
export const TOR_STATUSES = ['off', 'starting', 'ready', 'failed'] as const;
export type TorStatus = (typeof TOR_STATUSES)[number];

export type TorState = {
  status: TorStatus;
  /** Progresso da conexão à rede Tor, de 0 a 100. */
  progress: number;
};
