import type { ResourceProfile } from '../../../contracts/settings';

/**
 * Economia na bateria (RF-RES-13, FEAT-080): fora da tomada, o perfil Equilíbrio passa a usar as
 * regras do Economia (suspensão em 5 min, orçamento de CPU menor e dieta de página). Economia e
 * Desempenho foram escolhas do usuário e valem como estão.
 */
export function effectiveResourceProfile(
  profile: ResourceProfile,
  power: { batterySaver: boolean; onBattery: boolean },
): ResourceProfile {
  return profile === 'balanced' && power.batterySaver && power.onBattery ? 'economy' : profile;
}
