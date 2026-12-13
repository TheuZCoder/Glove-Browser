import { describe, expect, it } from 'vitest';
import { HISTORY_MENU_LIMIT, historyMenuItems, type HistoryPage } from './history-menu';

function pages(count: number): HistoryPage[] {
  return Array.from({ length: count }, (_, n) => ({
    url: `https://site.test/${String(n)}`,
    title: `Página ${String(n)}`,
  }));
}

describe('historyMenuItems (FEAT-158)', () => {
  it('CA-01: lista as páginas para trás, da mais perto para a mais longe', () => {
    const items = historyMenuItems({ pages: pages(4), index: 3 }, 'back');
    expect(items).toEqual([
      { offset: -1, label: 'Página 2' },
      { offset: -2, label: 'Página 1' },
      { offset: -3, label: 'Página 0' },
    ]);
  });

  it('CA-02: lista as páginas para a frente, da mais perto para a mais longe', () => {
    const items = historyMenuItems({ pages: pages(4), index: 1 }, 'forward');
    expect(items.map((item) => item.offset)).toEqual([1, 2]);
    expect(items[0]?.label).toBe('Página 2');
  });

  it('CA-04: no máximo 15 páginas', () => {
    const items = historyMenuItems({ pages: pages(40), index: 39 }, 'back');
    expect(items).toHaveLength(HISTORY_MENU_LIMIT);
    expect(items.at(-1)?.offset).toBe(-HISTORY_MENU_LIMIT);
  });

  it('CA-05: sem título mostra o site; título longo encurta; & aparece como está', () => {
    const list = {
      pages: [
        { url: 'https://sem-titulo.test/a?b', title: '  ' },
        { url: 'https://x.test/', title: `Tom & Jerry ${'a'.repeat(80)}` },
        { url: 'https://y.test/', title: 'Atual' },
      ],
      index: 2,
    };
    const [long, empty] = historyMenuItems(list, 'back');
    expect(empty?.label).toBe('sem-titulo.test');
    expect(long?.label.startsWith('Tom && Jerry')).toBe(true);
    expect(long?.label.endsWith('…')).toBe(true);
  });

  it('vazio quando não há para onde ir ou a posição é inválida', () => {
    expect(historyMenuItems({ pages: pages(3), index: 0 }, 'back')).toEqual([]);
    expect(historyMenuItems({ pages: pages(3), index: 2 }, 'forward')).toEqual([]);
    expect(historyMenuItems({ pages: [], index: -1 }, 'back')).toEqual([]);
    expect(historyMenuItems({ pages: pages(3), index: 7 }, 'back')).toEqual([]);
    expect(historyMenuItems({ pages: pages(3), index: 1.5 }, 'back')).toEqual([]);
  });
});
