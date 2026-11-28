import type { PermissionKind } from './permissions';

/** Um período em que um site teve uma permissão sensível liberada (FEAT-062). */
export type PermissionUse = {
  site: string;
  kind: PermissionKind;
  startedAt: number;
  /** `null` enquanto a página continua aberta com a permissão. */
  endedAt: number | null;
};

/** O diário das janelas normais, do uso mais recente ao mais antigo, desde `since`. */
export type PermissionDiary = { since: number; uses: PermissionUse[] };
