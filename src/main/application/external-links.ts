import type { ProtectionScope } from './ports';
import type { TabManager } from './tab-manager';

/** O que o roteador de links precisa de cada janela aberta. */
export type LinkWindow = {
  scope: ProtectionScope;
  tor: boolean;
  tabs: Pick<TabManager, 'open' | 'activePage' | 'closeActive'>;
};

export type ExternalLinkDependencies<W extends LinkWindow> = {
  /** Janelas abertas, da mais antiga à mais nova. */
  windows: () => Iterable<W>;
  /** O usuário quer os links de fora em quarentena (padrão: sim). */
  quarantine: () => boolean;
  /** Abre uma janela nova; com endereço, a primeira aba já vai para ele. */
  openWindow: (scope: ProtectionScope, address?: string, quarantined?: boolean) => void;
  /** Traz a janela para a frente. */
  focus: (window: W) => void;
};

/**
 * Links vindos de outro aplicativo (FEAT-058). Com a quarentena ligada, abrem numa janela
 * privada, sem os cookies das contas do usuário; um clique leva a página para uma janela normal.
 * O que chega antes de o Glove estar pronto espera por `ready`.
 */
export class ExternalLinks<W extends LinkWindow> {
  private pending: (string | null)[] | null = [];

  constructor(private readonly deps: ExternalLinkDependencies<W>) {}

  /** Um link de fora; `null` é o Glove aberto de novo sem link, que ganha uma janela. */
  receive(url: string | null): void {
    if (this.pending) this.pending.push(url);
    else this.route(url);
  }

  /** As janelas da partida já abriram: o que chegou antes vai agora. */
  ready(): void {
    const pending = this.pending ?? [];
    this.pending = null;
    for (const url of pending) this.route(url);
  }

  /** Leva a página da aba ativa de uma janela privada para uma janela normal. */
  openNormally(from: W): void {
    if (from.scope !== 'private' || from.tor) return;
    const page = from.tabs.activePage();
    if (!page) return;
    from.tabs.closeActive();
    this.openIn('normal', page.url, false);
  }

  private route(url: string | null): void {
    if (url === null) {
      this.deps.openWindow('normal');
      return;
    }
    const quarantined = this.deps.quarantine();
    this.openIn(quarantined ? 'private' : 'normal', url, quarantined);
  }

  /** Na janela mais nova do tipo, sem Tor; sem nenhuma, numa janela nova. */
  private openIn(scope: ProtectionScope, url: string, quarantined: boolean): void {
    let target: W | undefined;
    for (const window of this.deps.windows()) {
      if (window.scope === scope && !window.tor) target = window;
    }
    if (!target) {
      this.deps.openWindow(scope, url, quarantined);
      return;
    }
    target.tabs.open(url, quarantined);
    this.deps.focus(target);
  }
}
