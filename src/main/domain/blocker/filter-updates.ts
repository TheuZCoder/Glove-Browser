/** Idade a partir da qual as listas de filtros são baixadas de novo (FEAT-003). */
export const FILTER_UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** De quanto em quanto tempo o navegador confere se as listas venceram. */
export const FILTER_UPDATE_CHECK_MS = 60 * 60 * 1000;

/**
 * As listas devem ser atualizadas agora? Só com a atualização ligada e listas com 24 h ou mais.
 * Uma data no futuro (relógio do sistema alterado) também pede atualização.
 */
export function isFilterUpdateDue(options: {
  enabled: boolean;
  updatedAt: number | null;
  now: number;
}): boolean {
  if (!options.enabled) return false;
  if (options.updatedAt === null || options.updatedAt > options.now) return true;
  return options.now - options.updatedAt >= FILTER_UPDATE_INTERVAL_MS;
}
