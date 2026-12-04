import { describe, expect, it } from 'vitest';
import {
  clampSplitRatio,
  MAX_SPLIT_RATIO,
  MIN_SPLIT_RATIO,
  SPLIT_GAP,
  splitLeftWidth,
} from './layout';

describe('tela dividida (FEAT-123)', () => {
  it('mantém a proporção entre os limites e volta ao meio se não for número', () => {
    expect(clampSplitRatio(0.4)).toBe(0.4);
    expect(clampSplitRatio(0)).toBe(MIN_SPLIT_RATIO);
    expect(clampSplitRatio(1)).toBe(MAX_SPLIT_RATIO);
    expect(clampSplitRatio(Number.NaN)).toBe(0.5);
    expect(clampSplitRatio(Number.POSITIVE_INFINITY)).toBe(0.5);
  });

  it('desconta o vão e nunca devolve largura negativa', () => {
    expect(splitLeftWidth(1000 + SPLIT_GAP, 0.5)).toBe(500);
    expect(splitLeftWidth(0, 0.5)).toBe(0);
  });
});
