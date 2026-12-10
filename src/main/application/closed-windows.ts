import { siteOf } from '../domain/blocker/site';
import type { SavedWindow } from '../domain/session/saved-session';

/** Janelas normais fechadas que Ctrl+Shift+T e o menu da aba ainda reabrem (FEAT-148). */
export const MAX_CLOSED_WINDOWS = 5;

/** Uma janela normal fechada: as abas com página web e a da frente, só na memória. */
export type ClosedWindow = { closedId: number; window: SavedWindow };

/** A janela sem as abas do site; a da frente continua sendo a mesma página, ou a vizinha. */
function withoutSite(window: SavedWindow, site: string): SavedWindow | null {
  const activeUrl = window.tabs[window.active]?.url;
  const tabs = window.tabs.filter((tab) => siteOf(tab.url) !== site);
  if (tabs.length === 0) return null;
  const active = tabs.findIndex((tab) => tab.url === activeUrl);
  return { tabs, active: active === -1 ? Math.min(window.active, tabs.length - 1) : active };
}

/**
 * As janelas normais fechadas enquanto o Glove está aberto, da mais antiga para a mais recente
 * (FEAT-148). Só na memória do processo principal: nada vai para o disco, e as janelas privadas
 * e Tor nunca entram.
 */
export class ClosedWindows {
  private stack: ClosedWindow[] = [];
  private nextId = 1;

  get isEmpty(): boolean {
    return this.stack.length === 0;
  }

  /** Guarda a janela que vai fechar; sem aba com página web (`null`), não há o que reabrir. */
  remember(window: SavedWindow | null): void {
    if (!window) return;
    this.stack.push({ closedId: this.nextId++, window });
    if (this.stack.length > MAX_CLOSED_WINDOWS) this.stack.shift();
  }

  /** As janelas fechadas, da mais nova para a mais antiga. */
  recent(): readonly ClosedWindow[] {
    return [...this.stack].reverse();
  }

  /** Tira da lista a janela `closedId`, ou a última fechada sem número; `undefined` se não há. */
  take(closedId?: number): SavedWindow | undefined {
    if (closedId === undefined) return this.stack.pop()?.window;
    const position = this.stack.findIndex((closed) => closed.closedId === closedId);
    return position === -1 ? undefined : this.stack.splice(position, 1)[0]?.window;
  }

  /**
   * Apagar o histórico esquece as janelas fechadas (FEAT-023): só as abas de um site, ou tudo
   * com `null`. A janela que fica sem abas sai da lista. Devolve se algo mudou.
   */
  forget(site: string | null): boolean {
    if (this.stack.length === 0) return false;
    if (site === null) {
      this.stack = [];
      return true;
    }
    let changed = false;
    this.stack = this.stack.flatMap((closed) => {
      const kept = withoutSite(closed.window, site);
      if (kept?.tabs.length === closed.window.tabs.length) return [closed];
      changed = true;
      return kept ? [{ ...closed, window: kept }] : [];
    });
    return changed;
  }
}
