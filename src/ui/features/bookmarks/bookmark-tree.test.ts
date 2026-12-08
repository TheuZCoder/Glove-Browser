import { describe, expect, it } from 'vitest';
import type { BookmarkNode } from '../../../contracts/bookmarks';
import { childOnPathFrom, folderChoices, pathTo } from './bookmark-tree';

const folder = (id: number, parentId: number | null, title: string): BookmarkNode => ({
  id,
  parentId,
  kind: 'folder',
  title,
  url: null,
});

const nodes: BookmarkNode[] = [
  folder(1, null, 'Leitura'),
  folder(2, 1, 'Artigos'),
  folder(3, null, 'Trabalho'),
  { id: 4, parentId: 2, kind: 'bookmark', title: 'A', url: 'https://a.example/' },
];

describe('pathTo', () => {
  it('devolve as pastas da raiz até a atual', () => {
    expect(pathTo(nodes, 2).map(({ title }) => title)).toEqual(['Leitura', 'Artigos']);
    expect(pathTo(nodes, null)).toEqual([]);
  });

  it('não entra em ciclo se a árvore vier quebrada', () => {
    expect(pathTo([folder(1, 2, 'a'), folder(2, 1, 'b')], 1)).toHaveLength(2);
  });
});

describe('folderChoices', () => {
  it('lista o caminho das pastas, sem a pasta atual', () => {
    expect(folderChoices(nodes, 4, 2)).toEqual([
      { id: 1, label: 'Leitura' },
      { id: 3, label: 'Trabalho' },
    ]);
  });

  it('uma pasta não pode ir para dentro dela mesma', () => {
    expect(folderChoices(nodes, 1, null)).toEqual([{ id: 3, label: 'Trabalho' }]);
  });
});

describe('childOnPathFrom (FEAT-143)', () => {
  it('ao subir um nível, a pasta de onde se veio', () => {
    expect(childOnPathFrom(nodes, 2, 1)).toBe(2);
    expect(childOnPathFrom(nodes, 1, null)).toBe(1);
  });

  it('ao subir vários níveis, a filha da pasta aberta no caminho', () => {
    expect(childOnPathFrom(nodes, 2, null)).toBe(1);
  });

  it('ao entrar numa pasta ou saltar de lado, nenhuma', () => {
    expect(childOnPathFrom(nodes, null, 1)).toBeNull();
    expect(childOnPathFrom(nodes, 1, 2)).toBeNull();
    expect(childOnPathFrom(nodes, 3, 1)).toBeNull();
  });
});
