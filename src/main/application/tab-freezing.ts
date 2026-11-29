import {
  isHeldBack,
  nextSuspensionAt,
  selectTabsToSuspend,
} from '../domain/resources/tab-suspension';
import type { TabView } from './ports';
import type { SuspendableWindow } from './suspension-scheduler';
import type { TabHost } from './tab-host';
import { liveView, suspensionCandidatesOf, type TabRecord } from './tab-record';

/**
 * Congelar as abas de fundo de uma janela (FEAT-095), no formato do agendador da suspensão: o
 * mesmo temporizador único, o mesmo prazo por aba, as mesmas exceções (ativa, fixada, tocando
 * som, em chamada, carregando). Também fica de fora a página que pode mandar notificações: chat
 * e e-mail precisam seguir recebendo. Uma aba já congelada sai da conta até ser descongelada.
 */
/** O congelamento das abas de uma janela: pelo prazo (FEAT-095) e com a janela escondida (FEAT-103). */
export type WindowFreezing = SuspendableWindow & {
  /**
   * A janela foi minimizada ou a tela bloqueou (FEAT-103): congela também a aba ativa, com as
   * mesmas exceções. Mostrar de novo descongela as que foram congeladas por isso.
   */
  setWindowHidden(hidden: boolean): Promise<void>;
};

export function tabFreezingOf(
  tabs: readonly TabRecord[],
  activeId: () => number | null,
  { options, find, now }: Pick<TabHost, 'options' | 'find' | 'now'>,
): WindowFreezing {
  const viewOf = (id: number) => {
    const tab = find(id);
    return tab ? liveView(tab) : null;
  };
  const awake = () =>
    suspensionCandidatesOf(tabs, activeId(), options.usesCameraOrMicrophone).map((candidate) => {
      const view = viewOf(candidate.id);
      const url = find(candidate.id)?.url ?? '';
      const freezable =
        view !== null &&
        !view.isFrozen() &&
        !(options.sendsNotifications?.(view.contentsId, url) ?? false);
      return { ...candidate, hasPage: candidate.hasPage && freezable };
    });
  /** Congeladas porque a janela sumiu; só elas voltam quando ela aparece. */
  let frozenWhileHidden: TabView[] = [];
  const hideAll = async () => {
    const candidates = awake().filter((tab) => tab.hasPage && !tab.isPinned && !isHeldBack(tab));
    const views = candidates.map(({ id }) => viewOf(id)).filter((view) => view !== null);
    frozenWhileHidden = [...frozenWhileHidden, ...views];
    await Promise.all(views.map((view) => view.setFrozen(true)));
  };
  const revealAll = async () => {
    const views = frozenWhileHidden.filter((view) => !view.isDestroyed() && view.isFrozen());
    frozenWhileHidden = [];
    await Promise.all(views.map((view) => view.setFrozen(false)));
  };
  return {
    setWindowHidden: (hidden) => (hidden ? hideAll() : revealAll()),
    async suspendInactive(freezeAfterMs) {
      const ids = selectTabsToSuspend(awake(), now(), freezeAfterMs);
      const views = ids.map(viewOf).filter((view) => view !== null);
      await Promise.all(views.map((view) => view.setFrozen(true)));
    },
    nextSuspensionAt: (freezeAfterMs) => nextSuspensionAt(awake(), now(), freezeAfterMs),
  };
}
