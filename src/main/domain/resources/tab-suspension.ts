/**
 * Suspensão de abas inativas (FEAT-007, RF-RES-01..03, ADR-0007). Regras puras: quem chama
 * informa o estado de cada aba e recebe as que podem ser suspensas agora.
 */

export const RESOURCE_PROFILES = ['economy', 'balanced', 'performance'] as const;

export type ResourceProfile = (typeof RESOURCE_PROFILES)[number];

export const DEFAULT_RESOURCE_PROFILE: ResourceProfile = 'balanced';

const MINUTE = 60_000;

/**
 * Tempo em segundo plano até a suspensão, por perfil (D-21). `null`: nunca suspender por tempo.
 */
export const SUSPEND_AFTER_MS: Record<ResourceProfile, number | null> = {
  economy: 5 * MINUTE,
  balanced: 30 * MINUTE,
  performance: null,
};

/** De quanto em quanto tempo o navegador confere se há abas para suspender. */
export const SUSPENSION_CHECK_MS = MINUTE;

export function isResourceProfile(value: unknown): value is ResourceProfile {
  return typeof value === 'string' && (RESOURCE_PROFILES as readonly string[]).includes(value);
}

export type SuspensionCandidate = {
  id: number;
  isActive: boolean;
  /** A aba tem uma página carregada (não é nova guia, página de erro ou aba já suspensa). */
  hasPage: boolean;
  isLoading: boolean;
  /** Quando a aba deixou de ser a ativa (ms desde 1970). */
  inactiveSince: number;
  isAudible: boolean;
  /** Câmera ou microfone liberados para a página: pode ser uma chamada em andamento. */
  usesCameraOrMicrophone: boolean;
};

/**
 * Abas que podem ser suspensas agora. Nunca entram: a aba ativa, abas sem página, carregando,
 * tocando áudio ou com câmera/microfone liberados (RF-RES-02). Formulário editado é conferido
 * na hora de suspender, porque só a página sabe (ADR-0007).
 */
export function selectTabsToSuspend(
  tabs: readonly SuspensionCandidate[],
  now: number,
  suspendAfterMs: number | null,
): number[] {
  if (suspendAfterMs === null) return [];
  return tabs
    .filter(
      (tab) =>
        !tab.isActive &&
        tab.hasPage &&
        !tab.isLoading &&
        !tab.isAudible &&
        !tab.usesCameraOrMicrophone &&
        now - tab.inactiveSince >= suspendAfterMs,
    )
    .map(({ id }) => id);
}
