import { siteOf } from '../domain/blocker/site';
import { sightingOf, type Sighting } from '../domain/trackers/tracker-map';
import type { BlockerService } from './blocker-service';
import type { BlockedRequest } from './ports';
import type { PublishUrgency } from './state-publisher';
import type { TabManager } from './tab-manager';

export type RecordBlockedRequestDependencies = {
  blocker: Pick<BlockerService, 'recordBlocked'>;
  tabs: Pick<TabManager, 'recordBlocked'> | null;
  /** O domínio barrado foi visto no site da página (FEAT-056); quem recebe decide se grava. */
  sighted: (contentsId: number, sighting: Sighting) => void;
  publish: (urgency: PublishUrgency) => void;
};

/**
 * Conta um bloqueio na sessão e na aba dona da requisição (FEAT-001), põe o domínio no recibo
 * da página e, se ele veio de outro site, em "Quem te segue" (FEAT-056).
 */
export function recordBlockedRequest(
  event: BlockedRequest,
  { blocker, tabs, sighted, publish }: RecordBlockedRequestDependencies,
): void {
  blocker.recordBlocked(event.category);
  const { contentsId } = event;
  if (contentsId !== null) {
    tabs?.recordBlocked(contentsId, event.category, siteOf(event.requestUrl));
    const sighting = sightingOf(event.requestUrl, event.pageUrl);
    if (sighting) sighted(contentsId, sighting);
  }
  publish('background');
}
