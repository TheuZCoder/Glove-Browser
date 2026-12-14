import { describe, expect, it } from 'vitest';
import type { BookmarksBarItem } from '../../../contracts/bookmarks';
import { barItemLabel, visibleBarItems } from './bookmarks-bar';

const ITEMS: BookmarksBarItem[] = [
  { id: 1, kind: 'bookmark', title: 'Correio', url: 'https://mail.test/' },
  { id: 2, kind: 'folder', title: 'Trabalho', url: null },
];

describe('visibleBarItems (FEAT-162)', () => {
  it('mostra os itens lidos do principal', () => {
    expect(visibleBarItems(ITEMS, false)).toBe(ITEMS);
  });

  it('CA-08: com a tela compartilhada, nenhum favorito aparece', () => {
    expect(visibleBarItems(ITEMS, true)).toEqual([]);
  });

  it('antes da primeira leitura, nada', () => {
    expect(visibleBarItems(null, false)).toEqual([]);
  });
});

describe('barItemLabel (FEAT-162)', () => {
  it('usa o título e, sem ele, o site', () => {
    expect(barItemLabel(ITEMS[0]!, '?')).toBe('Correio');
    expect(
      barItemLabel({ id: 3, kind: 'bookmark', title: '  ', url: 'https://x.test/a' }, '?'),
    ).toBe('x.test');
    expect(barItemLabel({ id: 4, kind: 'folder', title: '', url: null }, 'Sem título')).toBe(
      'Sem título',
    );
  });
});
