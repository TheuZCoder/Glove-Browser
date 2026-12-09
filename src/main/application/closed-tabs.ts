import { siteOf } from '../domain/blocker/site';
import { liveView, type TabRecord } from './tab-record';
import type { TabHistory } from './ports';

/** Abas fechadas que Ctrl+Shift+T ainda reabre, por janela (RF-NAV-06). */
export const MAX_CLOSED_TABS = 25;

/** O que fica de uma aba fechada para reabri-la, só na memória da janela. */
export type ClosedTab = {
  /** Número da aba fechada na janela, para reabrir esta e não outra (FEAT-147). */
  closedId: number;
  index: number;
  title: string;
  url: string;
  history: TabHistory | null;
};

/** O que abre uma cópia da aba. */
export type PageCopy = Omit<ClosedTab, 'index' | 'closedId'>;

/** Página, título e histórico da aba, para abrir uma cópia dela (fechada ou duplicada). */
export function pageCopyOf(tab: TabRecord): PageCopy {
  return {
    title: tab.title,
    url: tab.url,
    history: tab.suspended ?? liveView(tab)?.historySnapshot() ?? null,
  };
}

/** As abas fechadas de uma janela, da mais antiga para a mais recente (RF-NAV-06). */
export class ClosedTabs {
  private readonly stack: ClosedTab[] = [];
  private nextId = 1;

  get isEmpty(): boolean {
    return this.stack.length === 0;
  }

  /** Guarda a aba que vai fechar; nova guia e aba sem endereço não contam. */
  remember(tab: TabRecord, index: number): void {
    if (tab.isNewTab || tab.url === '') return;
    this.stack.push({ closedId: this.nextId++, index, ...pageCopyOf(tab) });
    if (this.stack.length > MAX_CLOSED_TABS) this.stack.shift();
  }

  /** As `limit` abas fechadas mais recentes, da mais nova para a mais antiga (FEAT-147). */
  recent(limit: number): readonly ClosedTab[] {
    return this.stack.slice(-limit).reverse();
  }

  /**
   * Tira da pilha a aba `closedId`, ou a última fechada sem número, e a devolve; `undefined` se
   * ela já saiu ou a pilha está vazia.
   */
  take(closedId?: number): ClosedTab | undefined {
    if (closedId === undefined) return this.stack.pop();
    const position = this.stack.findIndex((closed) => closed.closedId === closedId);
    return position === -1 ? undefined : this.stack.splice(position, 1)[0];
  }

  /** Esquece as abas de um site, ou todas com `null`. Devolve se alguma saiu. */
  forget(site: string | null): boolean {
    const kept = this.stack.filter((closed) => site !== null && siteOf(closed.url) !== site);
    if (kept.length === this.stack.length) return false;
    this.stack.splice(0, this.stack.length, ...kept);
    return true;
  }
}
