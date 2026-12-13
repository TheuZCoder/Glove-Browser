import type { ResourceProfile } from '../../../contracts/settings';

/**
 * Modo jogo (FEAT-151, RF-RES-25): enquanto ligado, valem as regras do perfil Economia
 * (congelar em 1 min, suspender em 5 min, orçamento de CPU de 30% e dieta de página), seja qual
 * for o perfil escolhido. Ligar é um pedido explícito do usuário, então vale até no Desempenho.
 */
export function gameModeProfile(profile: ResourceProfile, gameMode: boolean): ResourceProfile {
  return gameMode ? 'economy' : profile;
}
