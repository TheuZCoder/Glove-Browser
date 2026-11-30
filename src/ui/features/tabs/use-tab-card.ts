import { useCallback, useEffect, useRef, useState } from 'react';
import type { TabMemory } from '../../../contracts/tasks';

/** Quanto o mouse ou o foco param na aba antes de a dica abrir. */
export const TAB_CARD_DELAY_MS = 500;
/** Tempo para o mouse sair da aba e entrar na dica sem que ela feche. */
const LEAVE_GRACE_MS = 150;

export type TabCardState = {
  tabId: number;
  /** Borda esquerda da aba na janela: a dica abre embaixo dela. */
  left: number;
  /** `undefined` enquanto mede; `null` quando não há o que medir. */
  memory: TabMemory | null | undefined;
};

/**
 * A dica da aba (FEAT-118): abre depois de meio segundo com o mouse ou o foco na aba e lê a
 * memória uma vez, ao abrir. Nada roda enquanto ela está fechada.
 */
export function useTabCard() {
  const [card, setCard] = useState<TabCardState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef(0);

  const clear = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  const close = useCallback(() => {
    clear();
    request.current += 1;
    setCard(null);
  }, [clear]);

  const show = useCallback(
    (tabId: number, element: HTMLElement) => {
      clear();
      timer.current = setTimeout(() => {
        const ticket = ++request.current;
        setCard({ tabId, left: element.getBoundingClientRect().left, memory: undefined });
        void window.glove.tasks.tabMemory(tabId).then((result) => {
          if (ticket !== request.current) return;
          setCard((open) =>
            open?.tabId === tabId ? { ...open, memory: result.ok ? result.value : null } : open,
          );
        });
      }, TAB_CARD_DELAY_MS);
    },
    [clear],
  );

  /** Sair da aba ou da dica: fecha logo, a menos que o mouse entre na outra. */
  const hide = useCallback(() => {
    clear();
    timer.current = setTimeout(close, LEAVE_GRACE_MS);
  }, [clear, close]);

  useEffect(() => clear, [clear]);

  return { card, show, hide, keep: clear, close };
}
