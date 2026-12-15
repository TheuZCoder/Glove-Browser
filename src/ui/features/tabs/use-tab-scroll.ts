import { useEffect, useRef, type WheelEvent } from 'react';

/**
 * Faixa de abas que rola quando as abas não cabem (BUG-009). Antes, as que passavam da largura
 * ficavam cortadas e sem como alcançar com o mouse, inclusive a aba nova recém-aberta.
 *
 * Nada fica rodando: a aba ativa só é trazida à vista quando ela muda de aba ou de lugar, e a
 * roda do mouse só mexe na rolagem quando chega um evento.
 */
export function useTabScroll(activeTabId: number | null, activeIndex: number) {
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTabId === null) return;
    const selected = stripRef.current?.querySelector('[role="tab"][aria-selected="true"]');
    // `nearest` não mexe se a aba já está à vista; sem `smooth`, não anima (custa CPU).
    selected?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeTabId, activeIndex]);

  /** A roda comum (vertical) rola a faixa para o lado, como no Edge e no Firefox. */
  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (event.deltaX !== 0 || event.deltaY === 0) return;
    event.currentTarget.scrollLeft += event.deltaY;
  };

  return { stripRef, onWheel };
}
