/**
 * Guardar sozinho as abas paradas (FEAT-135): ao abrir o Glove, a aba restaurada que não foi
 * para a frente nesses dias vai para "Abas guardadas". `null` desliga.
 */
export const ARCHIVE_IDLE_TABS_CHOICES = [7, 30] as const;

export type ArchiveIdleTabsAfter = (typeof ARCHIVE_IDLE_TABS_CHOICES)[number] | null;

export const DEFAULT_ARCHIVE_IDLE_TABS_AFTER: ArchiveIdleTabsAfter = null;

export function isArchiveIdleTabsAfter(value: unknown): value is ArchiveIdleTabsAfter {
  return value === null || ARCHIVE_IDLE_TABS_CHOICES.some((days) => days === value);
}
