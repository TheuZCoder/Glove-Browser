import { describe, expect, it } from 'vitest';
import { dropPosition, slotAt } from './tab-order';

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
