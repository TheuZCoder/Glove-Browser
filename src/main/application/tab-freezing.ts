import { nextSuspensionAt, selectTabsToSuspend } from '../domain/resources/tab-suspension';
import type { SuspendableWindow } from './suspension-scheduler';
import type { TabHost } from './tab-host';
import { liveView, suspensionCandidatesOf, type TabRecord } from './tab-record';

/**
 * Congelar as abas de fundo de uma janela (FEAT-095), no formato do agendador da suspensão: o
 * mesmo temporizador único, o mesmo prazo por aba, as mesmas exceções (ativa, fixada, tocando
 * som, em chamada, carregando). Também fica de fora a página que pode mandar notificações: chat
 * e e-mail precisam seguir recebendo. Uma aba já congelada sai da conta até ser descongelada.
 */
export function tabFreezingOf(
  tabs: readonly TabRecord[],
  activeId: () => number | null,
  { options, find, now }: Pick<TabHost, 'options' | 'find' | 'now'>,
): SuspendableWindow {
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
  return {
    async suspendInactive(freezeAfterMs) {
      const ids = selectTabsToSuspend(awake(), now(), freezeAfterMs);
      const views = ids.map(viewOf).filter((view) => view !== null);
      await Promise.all(views.map((view) => view.setFrozen(true)));
    },
    nextSuspensionAt: (freezeAfterMs) => nextSuspensionAt(awake(), now(), freezeAfterMs),
  };
}
