import type { TabManager } from './tab-manager';

/** O que a escolha da janela Tor precisa de cada janela aberta. */
export type TorLinkWindow = {
  tor: boolean;
  tabs: Pick<TabManager, 'open'>;
};

export type TorLinkDependencies<W extends TorLinkWindow> = {
  /** Janelas abertas, da mais antiga à mais nova. */
  windows: () => Iterable<W>;
  /** Abre uma janela Tor nova, com a primeira aba já indo para o endereço. */
  openTorWindow: (address: string) => void;
  /** Traz a janela para a frente. */
  focus: (window: W) => void;
};

/**
 * Leva um link para o Tor (FEAT-138): numa aba nova da janela Tor mais nova, como se o usuário
 * colasse o endereço lá, ou, sem nenhuma, numa janela Tor nova. Reaproveitar a janela aberta
 * poupa um processo de interface e a espera do tor conectar; a sessão das janelas normal e
 * privada (cookies, cache) nunca vai junto, porque o link segue só como endereço.
 *
 * Com a janela Tor cheia (limite de abas), o erro sobe para quem pediu, como em qualquer aba nova.
 */
export function openLinkInTor<W extends TorLinkWindow>(
  url: string,
  deps: TorLinkDependencies<W>,
): void {
  let target: W | undefined;
  for (const window of deps.windows()) {
    if (window.tor) target = window;
  }
  if (!target) {
    deps.openTorWindow(url);
    return;
  }
  target.tabs.open(url);
  deps.focus(target);
}
