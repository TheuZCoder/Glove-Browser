import { describe, expect, it } from 'vitest';
import { nextRadioIndex } from './radio-keys';

describe('nextRadioIndex (FEAT-081, CA-06)', () => {
  it('seta para a direita ou para baixo vai à próxima e volta ao início no fim', () => {
    expect(nextRadioIndex('ArrowRight', 0, 3)).toBe(1);
    expect(nextRadioIndex('ArrowDown', 1, 3)).toBe(2);
    expect(nextRadioIndex('ArrowRight', 2, 3)).toBe(0);
  });

  it('seta para a esquerda ou para cima vai à anterior e volta ao fim no início', () => {
    expect(nextRadioIndex('ArrowLeft', 2, 3)).toBe(1);
    expect(nextRadioIndex('ArrowUp', 0, 3)).toBe(2);
  });

  it('Home e End vão às pontas', () => {
    expect(nextRadioIndex('Home', 2, 3)).toBe(0);
    expect(nextRadioIndex('End', 0, 3)).toBe(2);
  });

  it('sem opção com foco, a seta vai à primeira (ou à última, para trás)', () => {
    expect(nextRadioIndex('ArrowRight', -1, 3)).toBe(0);
    expect(nextRadioIndex('ArrowLeft', -1, 3)).toBe(2);
  });

  it('outras teclas e grupo vazio não fazem nada', () => {
    expect(nextRadioIndex('Enter', 0, 3)).toBeNull();
    expect(nextRadioIndex('a', 0, 3)).toBeNull();
    expect(nextRadioIndex('ArrowRight', -1, 0)).toBeNull();
  });
});
