import { describe, expect, it } from 'vitest';
import { MAX_BOOKMARKS_BAR_ITEMS, type BookmarkNode } from '../../../contracts/bookmarks';
import {
  bookmarksBarItems,
  FOLDER_MENU_DEPTH_LIMIT,
  FOLDER_MENU_ITEM_LIMIT,
  folderMenuEntries,
  type FolderMenuEntry,
} from './bookmarks-bar';

function bookmark(id: number, parentId: number | null, title = `Site ${String(id)}`): BookmarkNode {
  return { id, parentId, kind: 'bookmark', title, url: `https://site${String(id)}.test/` };
}

function folder(id: number, parentId: number | null, title = `Pasta ${String(id)}`): BookmarkNode {
  return { id, parentId, kind: 'folder', title, url: null };
}

describe('bookmarksBarItems (FEAT-162)', () => {
  it('mostra só a raiz, na ordem da página, sem o aviso de disfarce', () => {
    const nodes: BookmarkNode[] = [
      bookmark(1, null),
      folder(2, null),
      bookmark(3, 2),
      { ...bookmark(4, null), lookalike: { shown: 'x', looksLike: null } },
    ];
    expect(bookmarksBarItems(nodes)).toEqual([
      { id: 1, kind: 'bookmark', title: 'Site 1', url: 'https://site1.test/' },
      { id: 2, kind: 'folder', title: 'Pasta 2', url: null },
      { id: 4, kind: 'bookmark', title: 'Site 4', url: 'https://site4.test/' },
    ]);
  });

  it('sem favoritos, a barra fica vazia', () => {
    expect(bookmarksBarItems([])).toEqual([]);
  });

  it('para no limite da barra', () => {
    const nodes = Array.from({ length: MAX_BOOKMARKS_BAR_ITEMS + 20 }, (_, n) => bookmark(n, null));
    expect(bookmarksBarItems(nodes)).toHaveLength(MAX_BOOKMARKS_BAR_ITEMS);
  });
});

function countEntries(entries: readonly FolderMenuEntry[]): number {
  return entries.reduce(
    (total, entry) => total + 1 + (entry.kind === 'folder' ? countEntries(entry.children) : 0),
    0,
  );
}

describe('folderMenuEntries (FEAT-162)', () => {
  it('CA-05: lista a pasta com subpastas como submenus, na ordem', () => {
    const nodes = [folder(1, null), bookmark(2, 1), folder(3, 1), bookmark(4, 3), folder(5, 1)];
    expect(folderMenuEntries(nodes, 1)).toEqual([
      { kind: 'bookmark', label: 'Site 2', url: 'https://site2.test/' },
      {
        kind: 'folder',
        label: 'Pasta 3',
        children: [{ kind: 'bookmark', label: 'Site 4', url: 'https://site4.test/' }],
      },
      { kind: 'folder', label: 'Pasta 5', children: [] },
    ]);
  });

  it('CA-05: a raiz ("Todos os favoritos") traz a árvore inteira', () => {
    const nodes = [bookmark(1, null), folder(2, null), bookmark(3, 2)];
    expect(countEntries(folderMenuEntries(nodes, null) ?? [])).toBe(3);
  });

  it('pasta apagada ou id de favorito não abre menu', () => {
    const nodes = [bookmark(1, null)];
    expect(folderMenuEntries(nodes, 99)).toBeNull();
    expect(folderMenuEntries(nodes, 1)).toBeNull();
  });

  it('CA-06: no máximo 500 itens no menu inteiro', () => {
    const nodes = [
      folder(1, null),
      ...Array.from({ length: 400 }, (_, n) => bookmark(10 + n, 1)),
      folder(2, null),
      ...Array.from({ length: 400 }, (_, n) => bookmark(1000 + n, 2)),
    ];
    expect(countEntries(folderMenuEntries(nodes, null) ?? [])).toBe(FOLDER_MENU_ITEM_LIMIT);
  });

  it('CA-06: pastas fundas demais ficam fora do menu', () => {
    const nodes: BookmarkNode[] = [];
    for (let id = 1; id <= 12; id++) nodes.push(folder(id, id === 1 ? null : id - 1));
    let depth = 0;
    let entries = folderMenuEntries(nodes, null) ?? [];
    while (entries[0]?.kind === 'folder') {
      depth++;
      entries = entries[0].children;
    }
    expect(depth).toBe(FOLDER_MENU_DEPTH_LIMIT - 1);
  });

  it('sem título mostra o site; & aparece como está no Windows', () => {
    const nodes = [folder(1, null), bookmark(2, 1, ''), bookmark(3, 1, 'Tom & Jerry')];
    expect(folderMenuEntries(nodes, 1)?.map((entry) => entry.label)).toEqual([
      'site2.test',
      'Tom && Jerry',
    ]);
  });
});
