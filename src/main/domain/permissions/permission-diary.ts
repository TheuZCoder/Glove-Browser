import type { PermissionUse } from '../../../contracts/permission-diary';

/**
 * Diário de permissões (FEAT-062, RF-PRM-05). Regras puras: quanto tempo o diário guarda e
 * como junta os usos que acabaram com os que ainda estão abertos.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** O diário mostra e guarda 30 dias, como o histórico de rastreadores. */
export const PERMISSION_DIARY_WINDOW_MS = 30 * DAY_MS;

/** Usos na lista: o bastante para um mês, pouco para a memória. */
export const PERMISSION_DIARY_LIMIT = 200;

/** Os usos em andamento primeiro, depois os encerrados; cada grupo do mais recente ao antigo. */
export function mergeDiary(
  open: readonly PermissionUse[],
  ended: readonly PermissionUse[],
  limit: number = PERMISSION_DIARY_LIMIT,
): PermissionUse[] {
  const byStart = (a: PermissionUse, b: PermissionUse) => b.startedAt - a.startedAt;
  return [...[...open].sort(byStart), ...ended].slice(0, limit);
}
