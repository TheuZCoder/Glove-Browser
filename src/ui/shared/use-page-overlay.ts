import { useCallback, useEffect, useRef, useState } from 'react';
import type { PageOverlay } from '../../contracts/channels';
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
  | 'connections'
  | 'trackers'
  | 'suggestions'
  | 'popups'
  | 'protocol'
  | 'screenShare'
  | 'downloads'
  | 'tab-search'
  | 'saved-tabs';

/** Painéis da barra: ficam ao lado da página, que encolhe e continua rodando (FEAT-075). */
const BESIDE_REASONS: ReadonlySet<OverlayReason> = new Set([
  'panel',
  'popups',
  'downloads',
  'tab-search',
]);

const NO_OVERLAY: PageOverlay = { cover: false, beside: false };

/** O que os motivos abertos pedem: algum cobre a página? Algum painel fica ao lado dela? */
export function overlayOf(reasons: ReadonlySet<OverlayReason>): PageOverlay {
  let { cover, beside } = NO_OVERLAY;
  for (const reason of reasons) {
    if (BESIDE_REASONS.has(reason)) beside = true;
    else cover = true;
  }
  return { cover, beside };
}

/**
 * Painéis da UI não conseguem ficar por cima da página nativa (BUG-001). Os painéis da barra
 * ficam ao lado dela: o principal encolhe a página, que segue viva (FEAT-075). O resto cobre a
 * página: enquanto houver um desses aberto, o principal tira a página da janela e devolve uma
 * foto dela, que a UI desenha por baixo. A página volta quando o último desses fecha.
 */
export function usePageOverlay(onError: (error: GloveError) => void) {
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [beside, setBeside] = useState(false);
  const reasons = useRef(new Set<OverlayReason>());
  const sent = useRef(NO_OVERLAY);

  const setOverlay = useCallback(
    (reason: OverlayReason, open: boolean) => {
      if (open) reasons.current.add(reason);
      else reasons.current.delete(reason);
      const overlay = overlayOf(reasons.current);
      const previous = sent.current;
      if (overlay.cover === previous.cover && overlay.beside === previous.beside) return;
      sent.current = overlay;

      setBeside(overlay.beside);
      if (!overlay.cover) setSnapshot(null);
      void window.glove.ui.setOverlay(overlay).then((result) => {
        if (!result.ok) {
          onError(result.error);
          return;
        }
        // Só usa a foto se a página continua coberta quando a resposta chega.
        if (sent.current.cover && result.value.snapshot !== null) {
          setSnapshot(result.value.snapshot);
        }
      });
    },
    [onError],
  );

  return { snapshot, beside, setOverlay };
}

type SetOverlay = (reason: OverlayReason, open: boolean) => void;

/** Pede a área da página enquanto `active` for verdadeiro, e devolve quando deixa de ser. */
export function useOverlayWhile(setOverlay: SetOverlay, reason: OverlayReason, active: boolean) {
  useEffect(() => {
    if (!active) return;
    setOverlay(reason, true);
    return () => {
      setOverlay(reason, false);
    };
  }, [active, reason, setOverlay]);
}

/** O `onOpenChange` de um painel: abrir pede a área da página, fechar devolve. */
export function useOverlayToggle(setOverlay: SetOverlay, reason: OverlayReason) {
  return useCallback(
    (open: boolean) => {
      setOverlay(reason, open);
    },
    [reason, setOverlay],
  );
}
