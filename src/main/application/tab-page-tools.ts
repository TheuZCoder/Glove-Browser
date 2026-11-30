import type { ExternalProtocolPrompt } from '../../contracts/external-protocols';
import type { TabManagerOptions } from './tab-manager-options';
import { endFind, findInTab, takeExternalPrompt } from './tab-page';
import type { TabRecord } from './tab-record';

/** Busca na página (FEAT-010) e pedido de abrir outro aplicativo (FEAT-012), na aba ativa. */
export type PageTools = {
  /** O mesmo texto vai ao próximo (ou anterior) resultado; texto novo recomeça; vazio encerra. */
  findInPage(text: string, forward: boolean): void;
  stopFindInPage(): void;
  /** Pedido da aba ativa para abrir outro aplicativo, se houver. */
  activeExternalPrompt(): ExternalProtocolPrompt | null;
  /** Resposta ao pedido da aba ativa; outro `promptId` (antigo ou de outra aba) é ignorado. */
  answerExternalProtocol(promptId: number, open: boolean): void;
};

export function pageToolsOf(
  active: () => TabRecord | undefined,
  options: Pick<TabManagerOptions, 'onChange' | 'openExternal'>,
): PageTools {
  const stopFindInPage = () => {
    const tab = active();
    if (tab?.findText == null) return;
    endFind(tab);
    options.onChange();
  };
  return {
    findInPage(text, forward) {
      const tab = active();
      if (!tab) return;
      const step = findInTab(tab, text, forward);
      if (step === 'searching') options.onChange();
      else if (step === 'stop') stopFindInPage();
    },
    stopFindInPage,
    activeExternalPrompt: () => active()?.externalPrompt ?? null,
    answerExternalProtocol(promptId, open) {
      const url = takeExternalPrompt(active(), promptId);
      if (url === null) return;
      if (open) options.openExternal?.(url);
      options.onChange();
    },
  };
}
