import type { BlockCount } from '../../../contracts/block-count';
import type { BlockerState } from '../../../contracts/browser-state';

export type ProtectionStatus = 'disabled' | 'allowed' | 'unavailable' | 'active' | 'starting';

/**
 * Estado exibido ao usuário. "Protegido" só aparece quando o motor realmente carregou (RF-ADB-06).
 * "Liberado" é a proteção desligada só no site da aba ativa (FEAT-002).
 */
export function protectionStatus(
  blocker: Pick<BlockerState, 'enabled' | 'ready' | 'error'> &
    Partial<Pick<BlockerState, 'exceptions'>>,
  site: string | null = null,
): ProtectionStatus {
  if (!blocker.enabled) return 'disabled';
  if (site !== null && blocker.exceptions?.includes(site)) return 'allowed';
  if (blocker.error) return 'unavailable';
  return blocker.ready ? 'active' : 'starting';
}

/** O interruptor do site só aparece com a proteção global ligada e uma página aberta (CA-06). */
export function showsSiteSwitch(blocker: Pick<BlockerState, 'enabled'>, site: string | null) {
  return blocker.enabled && site !== null;
}

const MAX_BADGE_COUNT = 999;

/**
 * Número exibido no botão de proteção (FEAT-001). `null` quando não deve aparecer: proteção
 * desligada, liberada ou indisponível (CA-05) ou nenhum bloqueio na página (decisão 1 da spec).
 */
export function blockedBadge(status: ProtectionStatus, count: BlockCount): string | null {
  const total = count.ads + count.trackers;
  if (status !== 'active' || total === 0) return null;
  return total > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(total);
}
