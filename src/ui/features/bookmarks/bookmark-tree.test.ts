import { describe, expect, it } from 'vitest';
import type { BookmarkNode } from '../../../contracts/bookmarks';
import {
  MAX_BOOKMARK_MATCHES,
  childOnPathFrom,
  folderChoices,
  pathTo,
  searchBookmarks,
} from './bookmark-tree';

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

describe('searchBookmarks (FEAT-157)', () => {
  const bookmark = (id: number, parentId: number | null, title: string, url: string) =>
    ({ id, parentId, kind: 'bookmark', title, url }) satisfies BookmarkNode;
  const tree: BookmarkNode[] = [
    ...nodes,
    bookmark(5, 2, 'Vídeos de culinária', 'https://receitas.example/videos'),
    bookmark(6, null, 'Banco', 'https://banco.example/'),
    folder(7, 3, 'Vídeos do curso'),
  ];
  const found = (query: string) =>
    searchBookmarks(tree, query).map(({ node, where }) => [node.title, where]);

  it('acha em qualquer pasta e diz onde o item mora', () => {
    expect(found('culinária')).toEqual([['Vídeos de culinária', 'Leitura / Artigos']]);
    expect(found('banco')).toEqual([['Banco', '']]);
  });

  it('ignora caixa e acento e procura também no endereço', () => {
    expect(found('VIDEO')).toEqual([
      ['Vídeos do curso', 'Trabalho'],
      ['Vídeos de culinária', 'Leitura / Artigos'],
    ]);
    expect(found('receitas.example')).toEqual([['Vídeos de culinária', 'Leitura / Artigos']]);
  });

  it('exige todas as palavras, em qualquer ordem', () => {
    expect(found('culinaria videos')).toEqual([['Vídeos de culinária', 'Leitura / Artigos']]);
    expect(found('culinaria banco')).toEqual([]);
  });

  it('texto vazio ou só espaços não acha nada', () => {
    expect(found('')).toEqual([]);
    expect(found('   ')).toEqual([]);
  });

  it('para no limite de achados', () => {
    const many = Array.from({ length: MAX_BOOKMARK_MATCHES + 5 }, (_, index) =>
      bookmark(100 + index, null, `Item ${String(index)}`, 'https://x.example/'),
    );
    expect(searchBookmarks(many, 'item')).toHaveLength(MAX_BOOKMARK_MATCHES);
  });
});
