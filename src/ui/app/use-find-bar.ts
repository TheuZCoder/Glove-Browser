import { useEffect, useState } from 'react';
import type { TabState } from '../../contracts/browser-state';

/**
 * Busca na página (FEAT-010). Ctrl+F abre, ou devolve o foco ao campo se a barra já está aberta.
 * A busca é da página da aba ativa: trocar de aba fecha a barra (o principal já encerrou).
 */
export function useFindBar(activeTab: TabState | undefined) {
  const [focusRequest, setFocusRequest] = useState(0);
  const [isOpen, setOpen] = useState(false);

  useEffect(
    () =>
      window.glove.browser.onOpenFind(() => {
        setOpen(true);
        setFocusRequest((count) => count + 1);
      }),
    [],
  );

  const target = activeTab && !activeTab.isNewTab && !activeTab.error ? activeTab.id : null;
  const [targetShown, setTargetShown] = useState(target);
  if (targetShown !== target) {
    setTargetShown(target);
    setOpen(false);
  }

  return {
    isShown: isOpen && target !== null,
    focusRequest,
    close: () => {
      setOpen(false);
    },
  };
}
