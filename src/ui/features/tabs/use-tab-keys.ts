import { useRef, type KeyboardEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { keyTarget } from './tab-order';

type TabKeyActions = {
  onActivate: (tabId: number) => void;
  onClose: (tabId: number) => void;
  /** Esc fecha a dica da aba (FEAT-118). */
  onEscape: () => void;
};

/**
 * Teclado no padrão de abas do WAI-ARIA: setas, Home e End trocam de aba; Delete fecha. Guarda o
 * elemento de cada aba para mover o foco junto.
 */
export function useTabKeys(tabs: readonly TabState[], actions: TabKeyActions) {
  const tabElements = useRef(new Map<number, HTMLDivElement>());

  const keyDown = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    const current = tabs[index];
    if (!current) return;
    if (event.key === 'Escape') {
      actions.onEscape();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      actions.onActivate(current.id);
      return;
    }
    // A fixada só fecha pelo menu dela (FEAT-090).
    if (event.key === 'Delete' && !current.pinned) {
      event.preventDefault();
      actions.onClose(current.id);
      return;
    }
    const target = keyTarget(event.key, index, tabs.length);
    const next = target === null ? undefined : tabs[target];
    if (!next) return;
    event.preventDefault();
    actions.onActivate(next.id);
    tabElements.current.get(next.id)?.focus();
  };

  const register = (tabId: number) => (element: HTMLDivElement | null) => {
    if (element) tabElements.current.set(tabId, element);
    else tabElements.current.delete(tabId);
  };

  return { keyDown, register };
}
