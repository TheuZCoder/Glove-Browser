import { isOneOf } from '../../../contracts/guards';
/**
 * Suspensão de abas inativas (FEAT-007, RF-RES-01..03, ADR-0007). Regras puras: quem chama
 * informa o estado de cada aba e recebe as que podem ser suspensas agora.
 */

import { RESOURCE_PROFILES, type ResourceProfile } from '../../../contracts/settings';

export { RESOURCE_PROFILES, type ResourceProfile };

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

/**
 * Tempo em segundo plano até congelar a página (FEAT-095), por perfil: ela fica na memória mas
 * para de rodar scripts, temporizadores e workers, e volta na hora ao ser aberta. Sempre antes
 * da suspensão; no perfil Desempenho, nunca.
 */
export const FREEZE_AFTER_MS: Record<ResourceProfile, number | null> = {
  economy: MINUTE,
  balanced: 5 * MINUTE,
  performance: null,
};

/**
 * Uma aba já vencida que não pode sair agora (tocando áudio, em chamada, carregando) é
 * conferida de novo depois deste tempo. O áudio e a câmera não avisam quando param.
 */
export const SUSPENSION_RETRY_MS = MINUTE;

export function isResourceProfile(value: unknown): value is ResourceProfile {
  return isOneOf(RESOURCE_PROFILES, value);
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
  /** O usuário fixou a aba (FEAT-090): ela nunca sai sozinha, só pelo gerenciador de tarefas. */
  isPinned: boolean;
};

/** A aba pode um dia ser suspensa sozinha: de fundo, com página e não fixada. */
function mayBeSuspended(tab: SuspensionCandidate): boolean {
  return !tab.isActive && tab.hasPage && !tab.isPinned;
}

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
      (tab) => mayBeSuspended(tab) && !isHeldBack(tab) && now - tab.inactiveSince >= suspendAfterMs,
    )
    .map(({ id }) => id);
}

/** A aba está impedida de sair agora, mesmo vencida (RF-RES-02). */
export function isHeldBack(tab: SuspensionCandidate): boolean {
  return tab.isLoading || tab.isAudible || tab.usesCameraOrMicrophone;
}

/**
 * Quando conferir de novo (FEAT-041): o prazo mais próximo entre as abas que podem um dia ser
 * suspensas, ou `null` quando nenhuma pode (perfil Desempenho, só a aba ativa, só novas guias).
 * Uma aba vencida mas impedida volta a ser conferida em `SUSPENSION_RETRY_MS`.
 */
export function nextSuspensionAt(
  tabs: readonly SuspensionCandidate[],
  now: number,
  suspendAfterMs: number | null,
): number | null {
  if (suspendAfterMs === null) return null;
  let next: number | null = null;
  for (const tab of tabs) {
    if (!mayBeSuspended(tab)) continue;
    const due = tab.inactiveSince + suspendAfterMs;
    const at = isHeldBack(tab) ? Math.max(due, now + SUSPENSION_RETRY_MS) : due;
    if (next === null || at < next) next = at;
  }
  return next;
}
