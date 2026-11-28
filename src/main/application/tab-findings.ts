import type { BlockCategory } from '../../contracts/block-count';
import { recordBlock } from '../domain/blocker/block-counter';
import { addToReceipt } from '../domain/trackers/tracker-map';
import { rememberSite, type PageFinding, type TabRecord } from './tab-record';

/** O que a rede e os escudos contam sobre a página de uma aba, sem efeito na UI. */

/** A aba que mostra o conteúdo web, se for desta janela. */
export function tabOfContents(
  tabs: readonly TabRecord[],
  contentsId: number,
): TabRecord | undefined {
  return tabs.find(({ view }) => view?.contentsId === contentsId);
}

/** Um site entra no aviso da aba (FEAT-055, FEAT-057). */
export function recordFinding(
  tab: TabRecord | undefined,
  finding: PageFinding,
  site: string,
): void {
  if (tab) tab[finding] = rememberSite(tab[finding], site);
}

/** Conta um bloqueio na aba; com o site, ele entra no recibo da página (FEAT-056). */
export function recordBlocked(
  tab: TabRecord | undefined,
  category: BlockCategory,
  site: string | null,
): boolean {
  if (!tab) return false;
  tab.blocked = recordBlock(tab.blocked, category);
  if (site !== null) tab.receipt = addToReceipt(tab.receipt, site);
  return true;
}
