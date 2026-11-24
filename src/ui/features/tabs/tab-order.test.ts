import { describe, expect, it } from 'vitest';
import { dropPosition, keyTarget, slotAt } from './tab-order';

describe('dropPosition', () => {
  it('solta antes de uma aba à esquerda', () => {
    expect(dropPosition(2, 0)).toBe(0);
  });

  it('desconta o lugar que a aba deixou ao ir para a direita', () => {
    expect(dropPosition(0, 3)).toBe(2);
    expect(dropPosition(0, 2)).toBe(1);
  });

  it('os dois vãos em volta da própria aba não mudam nada', () => {
    expect(dropPosition(1, 1)).toBeNull();
    expect(dropPosition(1, 2)).toBeNull();
  });
});

describe('slotAt', () => {
  it('metade esquerda é antes da aba, metade direita é depois', () => {
    expect(slotAt(3, 110, 100, 40)).toBe(3);
    expect(slotAt(3, 125, 100, 40)).toBe(4);
  });
});

describe('keyTarget', () => {
  it.each([
    ['ArrowRight', 0, 1],
    ['ArrowRight', 2, 0],
    ['ArrowLeft', 0, 2],
    ['ArrowLeft', 2, 1],
    ['Home', 2, 0],
    ['End', 0, 2],
    ['a', 1, null],
  ])('%s na aba %i de 3 vai para %s', (key, index, expected) => {
    expect(keyTarget(key, index, 3)).toBe(expected);
  });

  it('sem abas, nada', () => {
    expect(keyTarget('ArrowRight', 0, 0)).toBeNull();
  });
});
