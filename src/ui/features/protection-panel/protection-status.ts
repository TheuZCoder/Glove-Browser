import type { BlockerState } from '../../../contracts/browser-state';

export type ProtectionStatus = 'disabled' | 'unavailable' | 'active' | 'starting';

/** Estado exibido ao usuário. "Protegido" só aparece quando o motor realmente carregou (RF-ADB-06). */
export function protectionStatus(blocker: BlockerState): ProtectionStatus {
  if (!blocker.enabled) return 'disabled';
  if (blocker.error) return 'unavailable';
  return blocker.ready ? 'active' : 'starting';
}
