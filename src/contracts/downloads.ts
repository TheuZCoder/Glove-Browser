/** Estados de um download na lista do Glove (RF-DAT-03). */
export const DOWNLOAD_STATES = [
  'progressing',
  'paused',
  'completed',
  'cancelled',
  'interrupted',
] as const;

export type DownloadStateName = (typeof DOWNLOAD_STATES)[number];

/**
 * Um download da sessão, como a UI vê. O caminho no disco fica só no processo principal; a UI
 * recebe o nome do arquivo.
 */
export type DownloadState = {
  id: number;
  fileName: string;
  state: DownloadStateName;
  receivedBytes: number;
  /** 0 quando o site não informou o tamanho. */
  totalBytes: number;
  /** Interrompido, mas o Chromium consegue continuar de onde parou. */
  canResume: boolean;
  /** Falhou ou foi cancelado e dá para baixar de novo do mesmo endereço (FEAT-155). */
  canRetry: boolean;
};
