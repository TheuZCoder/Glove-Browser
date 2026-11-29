/** Capturar a página (FEAT-110): só a área que aparece, ou a página inteira. */
export type CaptureMode = 'visible' | 'full';

/** A página inteira para nesta altura (em pixels CSS): o Chromium não monta imagem maior. */
export const MAX_CAPTURE_HEIGHT = 16_384;

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * O nome do arquivo: `Captura exemplo.com 2026-11-29 22.05.09.png`, na hora local. Sem site
 * (página sem endereço da web), só a data.
 */
export function captureFileName(site: string | null, now: Date): string {
  const date = `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}.${pad(now.getMinutes())}.${pad(now.getSeconds())}`;
  return `Captura ${site === null ? '' : `${site} `}${date} ${time}.png`;
}

/** A área da página inteira que entra na imagem, com a altura no teto. */
export function fullPageClip(width: number, height: number) {
  return {
    x: 0,
    y: 0,
    width: Math.max(1, Math.ceil(width)),
    height: Math.max(1, Math.min(Math.ceil(height), MAX_CAPTURE_HEIGHT)),
    scale: 1,
  };
}
