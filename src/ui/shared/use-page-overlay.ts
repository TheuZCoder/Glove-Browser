import { useCallback, useRef, useState } from 'react';
import type { GloveError } from '../../contracts/result';

/** Quem pede a área da página: painéis, diálogos e a página de configurações. */
export type OverlayReason =
  | 'panel'
  | 'permission'
  | 'settings'
  | 'history'
  | 'bookmarks'
  | 'licenses'
  | 'tasks'
  | 'suggestions'
  | 'popups'
  | 'protocol'
  | 'downloads';

/**
 * Painéis da UI não conseguem ficar por cima da página nativa (BUG-001). Enquanto houver algum
 * motivo aberto, o principal tira a página da janela e devolve uma foto dela, que a UI desenha
 * por baixo. A página só volta quando o último motivo fecha.
 */
export function usePageOverlay(onError: (error: GloveError) => void) {
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const reasons = useRef(new Set<OverlayReason>());

  const setOverlay = useCallback(
    (reason: OverlayReason, open: boolean) => {
      const wasOpen = reasons.current.size > 0;
      if (open) reasons.current.add(reason);
      else reasons.current.delete(reason);
      const isOpen = reasons.current.size > 0;
      if (isOpen === wasOpen) return;

      if (!isOpen) setSnapshot(null);
      void window.glove.ui.setOverlay(isOpen).then((result) => {
        if (!result.ok) {
          onError(result.error);
          return;
        }
        // Só usa a foto se a sobreposição continua aberta quando a resposta chega.
        if (isOpen && reasons.current.size > 0) setSnapshot(result.value.snapshot);
      });
    },
    [onError],
  );

  return { snapshot, setOverlay };
}
