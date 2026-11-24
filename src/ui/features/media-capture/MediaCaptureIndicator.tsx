import { Mic, Video } from 'lucide-react';
import type { MediaCaptureKind } from '../../../contracts/permissions';
import { t } from '../../i18n';

type MediaCaptureIndicatorProps = {
  kinds: readonly MediaCaptureKind[];
  /** `toolbar` ao lado da barra de endereço; `tab` menor, dentro da aba. */
  variant: 'toolbar' | 'tab';
};

/**
 * Ícone de câmera ou microfone em uso na aba (RF-PRM-04). Some quando a página troca ou a aba
 * fecha: o Electron não avisa quando a captura termina (FEAT-013).
 */
export function MediaCaptureIndicator({ kinds, variant }: MediaCaptureIndicatorProps) {
  if (kinds.length === 0) return null;
  const label = t.mediaCapture.label(kinds);
  const size = variant === 'tab' ? 13 : 16;
  return (
    <span
      className={`media-capture media-capture-${variant}`}
      role="img"
      aria-label={label}
      title={variant === 'toolbar' ? `${label}\n${t.mediaCapture.hint}` : label}
      data-testid={`media-capture-${variant}`}
    >
      {kinds.includes('camera') ? (
        <Video size={size} aria-hidden="true" />
      ) : (
        <Mic size={size} aria-hidden="true" />
      )}
      {variant === 'toolbar' && kinds.length > 1 && <Mic size={size} aria-hidden="true" />}
    </span>
  );
}
