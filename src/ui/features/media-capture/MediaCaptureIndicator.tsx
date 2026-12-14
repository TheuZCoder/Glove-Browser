import { Mic, ScreenShare, Video } from 'lucide-react';
import type { MediaCaptureKind } from '../../../contracts/permissions';
import { t } from '../../i18n';

type MediaCaptureIndicatorProps = {
  kinds: readonly MediaCaptureKind[];
  /** `toolbar` ao lado da barra de endereço; `tab` menor, dentro da aba. */
  variant: 'toolbar' | 'tab';
};

const ICONS = { camera: Video, microphone: Mic, screen: ScreenShare } as const;

/**
 * Ícone de câmera, microfone ou tela compartilhada (FEAT-160) em uso na aba (RF-PRM-04). Some quando a página troca ou a aba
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
      {/* Na aba, só o ícone mais importante; na barra, um por dispositivo. */}
      {(variant === 'tab' ? kinds.slice(0, 1) : kinds).map((kind) => {
        const Icon = ICONS[kind];
        return <Icon key={kind} size={size} aria-hidden="true" />;
      })}
    </span>
  );
}
