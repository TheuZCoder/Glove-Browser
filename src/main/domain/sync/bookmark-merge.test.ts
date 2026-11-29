import { describe, expect, it } from 'vitest';
import {
  entriesOfNodes,
  entriesOfTree,
  entryKey,
  mergeBookmarks,
  type BookmarkEntry,
} from './bookmark-merge';

const bookmark = (url: string, path: string[] = []): BookmarkEntry => ({
  kind: 'bookmark',
  path,
  title: url,
  url,
});
const map = (...entries: BookmarkEntry[]) =>
  new Map(entries.map((entry) => [entryKey(entry), entry]));
const keys = (...entries: BookmarkEntry[]) => new Set(entries.map(entryKey));

describe('junção dos favoritos', () => {
  const a = bookmark('https://a.example/');
  const b = bookmark('https://b.example/');
  const c = bookmark('https://c.example/');

  it('sem base, junta os dois lados', () => {
    const merge = mergeBookmarks(map(a), map(b), new Set());
    expect(merge.add).toEqual([b]);
    expect(merge.remove).toEqual([]);
    expect(new Set(merge.keys)).toEqual(keys(a, b));
  });

  it('o que o outro lado apagou sai daqui; o que este lado apagou não volta', () => {
    // Base com a, b e c; aqui apagaram c; lá apagaram b.
    const merge = mergeBookmarks(map(a, b), map(a, c), keys(a, b, c));
    expect(merge.add).toEqual([]);
    expect(merge.remove).toEqual([entryKey(b)]);
    expect(merge.keys).toEqual([entryKey(a)]);
  });

  it('item novo dos dois lados fica; pasta entra antes do que vai dentro dela', () => {
    const folder: BookmarkEntry = {
      kind: 'folder',
      path: ['Trabalho'],
      title: 'Trabalho',
      url: null,
    };
    const inside = bookmark('https://docs.example/', ['Trabalho']);
    const merge = mergeBookmarks(map(a), map(a, inside, folder), keys(a));
    expect(merge.add).toEqual([folder, inside]);
  });

  it('a árvore do arquivo e a lista do Glove dão as mesmas chaves', () => {
    const fromTree = entriesOfTree([
      {
        kind: 'folder',
        title: 'Trabalho',
        children: [{ kind: 'bookmark', title: 'Docs', url: 'https://docs.example/' }],
      },
    ]);
    const fromNodes = entriesOfNodes([
      { id: 1, parentId: null, kind: 'folder', title: 'Trabalho', url: null },
      { id: 2, parentId: 1, kind: 'bookmark', title: 'Docs', url: 'https://docs.example/' },
      { id: 3, parentId: 1, kind: 'bookmark', title: 'Docs de novo', url: 'https://docs.example/' },
    ]);
    expect([...fromNodes.keys()]).toEqual([...fromTree.keys()]);
    expect(fromNodes.get([...fromNodes.keys()][1] ?? '')?.ids).toEqual([2, 3]);
  });
});
