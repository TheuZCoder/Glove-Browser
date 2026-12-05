import { describe, expect, it } from 'vitest';
import { captureFileName, fullPageClip, MAX_CAPTURE_HEIGHT } from './page-capture';

describe('capturar a página (FEAT-110)', () => {
  it('dá ao arquivo o site e a hora local', () => {
    const now = new Date(2026, 10, 9, 8, 5, 3);
    expect(captureFileName('exemplo.com', now)).toBe('Captura exemplo.com 2026-11-09 08.05.03.png');
    expect(captureFileName(null, now)).toBe('Captura 2026-11-09 08.05.03.png');
  });

  it('a página inteira para no teto de altura e nunca fica vazia', () => {
    expect(fullPageClip(1280.4, 90_000)).toEqual({
      x: 0,
      y: 0,
      width: 1281,
      height: MAX_CAPTURE_HEIGHT,
      scale: 1,
    });
    expect(fullPageClip(0, 0)).toMatchObject({ width: 1, height: 1 });
  });
});
