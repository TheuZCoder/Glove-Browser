import { describe, expect, it } from 'vitest';
import { focusIndexAfterRemoval } from './use-focus-after-removal';

describe('focusIndexAfterRemoval (FEAT-134)', () => {
  it('a linha seguinte toma o lugar da que saiu', () => {
    expect(focusIndexAfterRemoval(0, 3)).toBe(0);
    expect(focusIndexAfterRemoval(2, 4)).toBe(2);
  });

  it('se a que saiu era a última, vai para a nova última', () => {
    expect(focusIndexAfterRemoval(3, 3)).toBe(2);
    expect(focusIndexAfterRemoval(5, 1)).toBe(0);
  });

  it('lista vazia: nenhum controle (o foco vai para o aviso de lista vazia)', () => {
    expect(focusIndexAfterRemoval(0, 0)).toBeNull();
    expect(focusIndexAfterRemoval(2, 0)).toBeNull();
  });

  it('contagem negativa não sai da lista', () => {
    expect(focusIndexAfterRemoval(-1, 2)).toBe(0);
  });
});
