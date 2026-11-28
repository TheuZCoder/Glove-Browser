import { describe, expect, it } from 'vitest';
import { idAtShortcut, moveInList, neighborId, stepPosition } from './tab-positions';

const tabs = () => [{ id: 1 }, { id: 2 }, { id: 3 }];

describe('posições das abas', () => {
  it('a vizinha dá a volta nas pontas', () => {
    expect(neighborId(tabs(), 3, 1)).toBe(1);
    expect(neighborId(tabs(), 1, -1)).toBe(3);
    expect(neighborId([{ id: 1 }], 1, 1)).toBeNull();
  });

  it('mover uma casa não dá a volta', () => {
    expect(stepPosition(tabs(), 2, 1)).toBe(2);
    expect(stepPosition(tabs(), 3, 1)).toBeNull();
    expect(stepPosition(tabs(), 1, -1)).toBeNull();
  });

  it('mover para fora da lista vai para a ponta', () => {
    const list = tabs();
    expect(moveInList(list, 1, 99)).toBe(true);
    expect(list.map(({ id }) => id)).toEqual([2, 3, 1]);
    expect(moveInList(list, 1, 2)).toBe(false);
    expect(moveInList(list, 7, 0)).toBe(false);
  });

  it('Ctrl+1..8 é a posição; Ctrl+9 é a última', () => {
    expect(idAtShortcut(tabs(), 1)).toBe(1);
    expect(idAtShortcut(tabs(), 3)).toBe(3);
    expect(idAtShortcut(tabs(), 5)).toBeNull();
    expect(idAtShortcut(tabs(), 9)).toBe(3);
  });
});
