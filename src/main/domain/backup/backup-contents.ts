import * as v from 'valibot';

/** Formato do conteúdo do backup, depois de decifrado (FEAT-111). */
export const BACKUP_FORMAT = 'glove-backup';
export const BACKUP_VERSION = 1;

/**
 * O que vai no backup. Cada parte é conferida pelo dono dela na hora de restaurar: os favoritos
 * pelo leitor de HTML (FEAT-020), as preferências pela migração de sempre e as regras pelo
 * arquivo delas. Aqui só o envelope.
 */
export type BackupContents = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  /** ISO 8601. */
  createdAt: string;
  /** Favoritos no HTML do Netscape, o mesmo da exportação. */
  bookmarksHtml: string;
  preferences: unknown;
  customFilters: unknown;
};

const contentsSchema = v.object({
  format: v.literal(BACKUP_FORMAT),
  version: v.literal(BACKUP_VERSION),
  createdAt: v.pipe(v.string(), v.maxLength(64)),
  bookmarksHtml: v.string(),
  preferences: v.unknown(),
  customFilters: v.unknown(),
});

/** Lê o conteúdo decifrado; `null` se não for um backup do Glove nesta versão. */
export function parseBackupContents(text: string): BackupContents | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = v.safeParse(contentsSchema, raw);
  return parsed.success ? parsed.output : null;
}

/** Nome sugerido ao exportar: `glove-backup-AAAA-MM-DD.glove`. */
export function backupFileName(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `glove-backup-${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.glove`;
}
