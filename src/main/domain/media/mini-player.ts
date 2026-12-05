import type { MiniPlayerState } from '../../../contracts/mini-player';

/**
 * O que o script do Glove viu de vídeo num quadro da página (FEAT-125). As áreas são as do maior
 * vídeo tocando e do maior pausado, em pixels; 0 sem nenhum. Vem da página: só vale conferido.
 */
export type FrameVideos = { playing: number; paused: number; floating: boolean };

/** Maior que qualquer tela; acima disso a página mentiu. */
const MAX_AREA = 1e9;

function isArea(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_AREA;
}

/** O relatório de um quadro, conferido; `null` se não tem a forma esperada. */
export function frameVideosOf(value: unknown): FrameVideos | null {
  if (typeof value !== 'object' || value === null) return null;
  const { playing, paused, floating } = value as Record<string, unknown>;
  if (!isArea(playing) || !isArea(paused) || typeof floating !== 'boolean') return null;
  return { playing, paused, floating };
}

/** O estado do modo mini da página, somando os quadros dela. */
export function miniPlayerStateOf(frames: readonly (FrameVideos | null)[]): MiniPlayerState {
  if (frames.some((frame) => frame?.floating === true)) return 'open';
  return frames.some((frame) => (frame?.playing ?? 0) > 0) ? 'available' : 'none';
}

/** Vídeo tocando sempre ganha do pausado; entre iguais, o maior. */
function scoreOf(frame: FrameVideos | null): number {
  if (frame === null) return 0;
  return frame.playing > 0 ? MAX_AREA + frame.playing : frame.paused;
}

/**
 * O quadro cujo vídeo vai flutuar: o do maior vídeo tocando; sem nenhum tocando, o do maior
 * pausado (o atalho também serve para o vídeo parado). `null` se a página não tem vídeo.
 */
export function frameToFloat(frames: readonly (FrameVideos | null)[]): number | null {
  let best: number | null = null;
  let bestScore = 0;
  frames.forEach((frame, index) => {
    const score = scoreOf(frame);
    if (score > bestScore) {
      best = index;
      bestScore = score;
    }
  });
  return best;
}
