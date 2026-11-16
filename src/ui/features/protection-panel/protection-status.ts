import type { BlockCount } from '../../../contracts/block-count';
import type { BlockerState } from '../../../contracts/browser-state';

export type ProtectionStatus = 'disabled' | 'unavailable' | 'active' | 'starting';

/** Estado exibido ao usuário. "Protegido" só aparece quando o motor realmente carregou (RF-ADB-06). */
export function protectionStatus(
  blocker: Pick<BlockerState, 'enabled' | 'ready' | 'error'>,
): ProtectionStatus {
  if (!blocker.enabled) return 'disabled';
  if (blocker.error) return 'unavailable';
  return blocker.ready ? 'active' : 'starting';
}

const MAX_BADGE_COUNT = 999;

/**
 * Número exibido no botão de proteção (FEAT-001). `null` quando não deve aparecer: proteção
 * desligada ou indisponível (CA-05) ou nenhum bloqueio na página (decisão 1 da spec).
 */
export function blockedBadge(status: ProtectionStatus, count: BlockCount): string | null {
  const total = count.ads + count.trackers;
  if (status !== 'active' || total === 0) return null;
  return total > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(total);
}
