import type { TabHost } from './tab-host';
import { liveView, type TabRecord } from './tab-record';

/**
 * Modo mini das abas de uma janela (FEAT-125): o vídeo numa janelinha flutuante, sempre por cima.
 * Abre pelo botão ou pelo atalho e, com a opção ligada, sozinho quando o usuário sai da aba ou
 * minimiza a janela com um vídeo tocando. O que abriu sozinho fecha quando ele volta; o que ele
 * abriu fica até ele fechar.
 */
export type MiniPlayers = {
  /** Abre ou fecha o modo mini do vídeo da aba ativa. */
  toggle(): Promise<void>;
  /**
   * O usuário saiu da janela (`true`): minimizou ou foi para outro programa, como um jogo. O vídeo
   * tocando na aba ativa flutua, como ao trocar de aba, e volta para a página quando ele volta.
   * Ao minimizar, termina antes de a janela congelar as abas (FEAT-103).
   */
  windowAway(away: boolean): Promise<void>;
  /** O usuário trocou de aba: a que saiu da frente pode flutuar e a que voltou, recolher. */
  switched(from: TabRecord | undefined, to: TabRecord): Promise<void>;
};

export function miniPlayersOf(
  { options, refresh }: Pick<TabHost, 'options' | 'refresh'>,
  active: () => TabRecord | undefined,
): MiniPlayers {
  const open = async (tab: TabRecord, byLeaving: boolean) => {
    const view = liveView(tab);
    if (!view || tab.isNewTab) return;
    if (await view.openMiniPlayer()) {
      tab.miniPlayer = 'open';
      tab.miniPlayerByLeaving = byLeaving;
      refresh();
    }
  };
  const close = async (tab: TabRecord) => {
    tab.miniPlayerByLeaving = false;
    await liveView(tab)?.closeMiniPlayer();
  };
  const left = async (tab: TabRecord) => {
    if (tab.miniPlayer === 'available' && (options.autoMiniPlayer?.() ?? false)) {
      await open(tab, true);
    }
  };
  const arrived = async (tab: TabRecord) => {
    if (tab.miniPlayerByLeaving && tab.miniPlayer === 'open') await close(tab);
  };
  return {
    toggle: async () => {
      const tab = active();
      if (tab) await (tab.miniPlayer === 'open' ? close(tab) : open(tab, false));
    },
    windowAway: async (away) => {
      const tab = active();
      if (tab) await (away ? left(tab) : arrived(tab));
    },
    switched: async (from, to) => {
      await Promise.all([from && left(from), arrived(to)]);
    },
  };
}
