import { useCallback, useState } from 'react';
import type { GloveError } from '../../contracts/result';

/**
 * Painéis da UI não conseguem ficar por cima da página nativa (BUG-001). Ao abrir um painel,
 * o principal tira a página da janela e devolve uma foto dela, que a UI desenha por baixo.
 */
export function usePageOverlay(onError: (error: GloveError) => void) {
  const [snapshot, setSnapshot] = useState<string | null>(null);

  const setOverlay = useCallback(
    (open: boolean) => {
      if (!open) setSnapshot(null);
      void window.glove.ui.setOverlay(open).then((result) => {
        if (!result.ok) {
          onError(result.error);
          return;
        }
        if (open) setSnapshot(result.value.snapshot);
      });
    },
    [onError],
  );

  return { snapshot, setOverlay };
}
