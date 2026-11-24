import type { BlockerService } from './blocker-service';
import type { BlockedRequest } from './ports';
import type { PublishUrgency } from './state-publisher';
import type { TabManager } from './tab-manager';

export type RecordBlockedRequestDependencies = {
  blocker: Pick<BlockerService, 'recordBlocked'>;
  tabs: Pick<TabManager, 'recordBlocked'> | null;
  publish: (urgency: PublishUrgency) => void;
};

/** Conta um bloqueio na sessão e na aba dona da requisição (FEAT-001). */
export function recordBlockedRequest(
  event: BlockedRequest,
  { blocker, tabs, publish }: RecordBlockedRequestDependencies,
): void {
  blocker.recordBlocked(event.category);
  if (event.contentsId !== null) tabs?.recordBlocked(event.contentsId, event.category);
  publish('background');
}
