import { siteOf } from '../domain/blocker/site';
import { liveView, type TabRecord } from './tab-record';
import type { TabHistory } from './ports';

/** Abas fechadas que Ctrl+Shift+T ainda reabre, por janela (RF-NAV-06). */
export const MAX_CLOSED_TABS = 25;

/** O que fica de uma aba fechada para reabri-la, só na memória da janela. */
export type ClosedTab = {
  index: number;
  title: string;
  url: string;
  history: TabHistory | null;
};

/** Página, título e histórico da aba, para abrir uma cópia dela (fechada ou duplicada). */
export function pageCopyOf(tab: TabRecord): Omit<ClosedTab, 'index'> {
  return {
    title: tab.title,
    url: tab.url,
    history: tab.suspended ?? liveView(tab)?.historySnapshot() ?? null,
  };
}

/** As abas fechadas de uma janela, da mais antiga para a mais recente (RF-NAV-06). */
export class ClosedTabs {
  private readonly stack: ClosedTab[] = [];

  get isEmpty(): boolean {
    return this.stack.length === 0;
  }

  /** Guarda a aba que vai fechar; nova guia e aba sem endereço não contam. */
  remember(tab: TabRecord, index: number): void {
    if (tab.isNewTab || tab.url === '') return;
    this.stack.push({ index, ...pageCopyOf(tab) });
    if (this.stack.length > MAX_CLOSED_TABS) this.stack.shift();
  }

  /** A última aba fechada, sem tirá-la da pilha. */
  last(): ClosedTab | undefined {
    return this.stack.at(-1);
  }

  pop(): void {
    this.stack.pop();
  }

  /** Esquece as abas de um site, ou todas com `null`. Devolve se alguma saiu. */
  forget(site: string | null): boolean {
    const kept = this.stack.filter((closed) => site !== null && siteOf(closed.url) !== site);
    if (kept.length === this.stack.length) return false;
    this.stack.splice(0, this.stack.length, ...kept);
    return true;
  }
}
