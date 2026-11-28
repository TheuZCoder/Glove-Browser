import { isHeldBack, type SuspensionCandidate } from './tab-suspension';

/**
 * Suspensão sob pressão de memória (FEAT-045, RF-RES-01, D-21): quando falta RAM no sistema, a
 * aba de fundo mais antiga sai primeiro, em qualquer perfil, inclusive Desempenho.
 */

/** O que o sistema informa, em KiB (como `process.getSystemMemoryInfo()` do Electron). */
export type SystemMemory = { totalKb: number; freeKb: number };

const MIB_IN_KB = 1024;
/** Abaixo disto livre, é pressão em qualquer computador. */
export const PRESSURE_FLOOR_KB = 512 * MIB_IN_KB;
/** Acima disto livre, nunca é pressão, mesmo em computadores com muita RAM. */
export const PRESSURE_CEILING_KB = 2048 * MIB_IN_KB;
/** Fração da RAM total que, livre, ainda é folga. */
const PRESSURE_FRACTION = 0.1;

/** Uma aba que acabou de ir para o fundo não sai na hora: o usuário pode voltar a ela. */
export const PRESSURE_MIN_BACKGROUND_MS = 60_000;

/** Quanto livre é o mínimo: 10% da RAM, entre 512 MiB e 2 GiB. */
export function pressureThresholdKb(totalKb: number): number {
  return Math.min(PRESSURE_CEILING_KB, Math.max(PRESSURE_FLOOR_KB, totalKb * PRESSURE_FRACTION));
}

/** Falta memória agora. Valores inválidos (o sistema não informou) nunca contam como pressão. */
export function isUnderMemoryPressure({ totalKb, freeKb }: SystemMemory): boolean {
  if (!Number.isFinite(totalKb) || !Number.isFinite(freeKb) || totalKb <= 0 || freeKb < 0) {
    return false;
  }
  return freeKb < pressureThresholdKb(totalKb);
}

/**
 * A aba de fundo que sairia primeiro sob pressão: a que está há mais tempo no fundo, entre as que
 * podem sair (RF-RES-02). Sem o tempo mínimo: quem chama confere com o relógio, para saber se
 * vale manter a conferência armada mesmo antes de alguma aba poder sair.
 */
export function oldestBackgroundTab(
  tabs: readonly SuspensionCandidate[],
): { id: number; inactiveSince: number } | null {
  let oldest: SuspensionCandidate | null = null;
  for (const tab of tabs) {
    if (tab.isActive || !tab.hasPage || tab.isPinned || isHeldBack(tab)) continue;
    if (oldest === null || tab.inactiveSince < oldest.inactiveSince) oldest = tab;
  }
  return oldest && { id: oldest.id, inactiveSince: oldest.inactiveSince };
}
