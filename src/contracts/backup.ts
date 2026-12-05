/** Senhas menores que isto são recusadas: o backup sai do computador (FEAT-111). */
export const MIN_BACKUP_PASSWORD_LENGTH = 8;
/** Limite da senha: protege o scrypt de um texto enorme. */
export const MAX_BACKUP_PASSWORD_LENGTH = 1024;

export type BackupExportResult = { exported: boolean };

/** `null`: o usuário fechou o seletor de arquivo sem escolher. */
export type BackupImportResult = {
  restored: null | { bookmarks: number; rules: number; lists: number };
};
