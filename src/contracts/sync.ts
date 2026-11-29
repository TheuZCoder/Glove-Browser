/**
 * Pasta de sincronização (FEAT-112). `problem`:
 * - `locked`: o cofre de senhas do sistema não abriu a chave guardada;
 * - `password-changed`: o arquivo da pasta foi cifrado com outra senha;
 * - `unreadable`: a pasta sumiu ou o arquivo não é um backup do Glove.
 */
export type SyncProblem = 'locked' | 'password-changed' | 'unreadable';

export type SyncStatus = {
  folder: string | null;
  /** ISO 8601 da última sincronização que deu certo. */
  lastSyncAt: string | null;
  problem: SyncProblem | null;
};

/** O arquivo que o Glove grava na pasta escolhida. */
export const SYNC_FILE_NAME = 'glove-sync.glove';
