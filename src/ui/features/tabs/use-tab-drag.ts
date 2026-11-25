import { useState, type DragEvent, type HTMLAttributes } from 'react';
import { dropPosition, slotAt } from './tab-order';

/** Aba sendo arrastada e o vão onde ela cairia agora. */
type Drag = { tabId: number; from: number; slot: number | null };

export type TabDragHandlers = Pick<
  HTMLAttributes<HTMLDivElement>,
  'onDragStart' | 'onDragOver' | 'onDrop' | 'onDragEnd'
>;

/**
 * Arrastar e soltar abas para reordenar (FEAT-015). As regras de onde a aba cai ficam em
 * `tab-order.ts`; aqui só há o estado do arrasto e os eventos do DOM.
 */
export function useTabDrag(tabCount: number, onMove: (tabId: number, toIndex: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);

  function hover(event: DragEvent<HTMLDivElement>, index: number): void {
    if (!drag) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const slot = slotAt(index, event.clientX, left, width);
    if (slot !== drag.slot) setDrag({ ...drag, slot });
  }

  function drop(event: DragEvent<HTMLDivElement>): void {
    if (!drag) return;
    event.preventDefault();
    const to = drag.slot === null ? null : dropPosition(drag.from, drag.slot);
    if (to !== null) onMove(drag.tabId, to);
    setDrag(null);
  }

  return {
    draggingId: drag?.tabId ?? null,
    /** Linha que mostra onde a aba cai; só nos vãos que mudam a ordem. */
    markerAt: (index: number): 'before' | 'after' | null => {
      const slot = drag?.slot ?? null;
      if (!drag || slot === null || dropPosition(drag.from, slot) === null) return null;
      if (slot === index) return 'before';
      if (slot === index + 1 && index === tabCount - 1) return 'after';
      return null;
    },
    /** Os eventos de arrasto da aba em `index`; `data` vai junto porque o Chromium exige. */
    handlersFor: (tabId: number, index: number, data: string): TabDragHandlers => ({
      onDragStart: (event) => {
        event.dataTransfer.effectAllowed = 'move';
        // Sem dado, o Chromium não começa o arrasto.
        event.dataTransfer.setData('text/plain', data);
        setDrag({ tabId, from: index, slot: null });
      },
      onDragOver: (event) => {
        hover(event, index);
      },
      onDrop: drop,
      onDragEnd: () => {
        setDrag(null);
      },
    }),
  };
}
