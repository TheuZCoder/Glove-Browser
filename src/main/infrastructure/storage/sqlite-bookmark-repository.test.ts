import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../application/ports';
import { SqliteBookmarkRepository } from './sqlite-bookmark-repository';

describe('SqliteBookmarkRepository', () => {
  let directory: string;
  let path: string;
  let logger: Logger;
  const opened: SqliteBookmarkRepository[] = [];

  const open = () => {
    const repository = new SqliteBookmarkRepository({ path, logger, now: () => 1 });
    opened.push(repository);
    return repository;
  };
  const shape = (repository: SqliteBookmarkRepository) =>
    repository.list().map(({ id, parentId, title }) => [id, parentId, title]);

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'glove-bookmarks-'));
    path = join(directory, 'perfil', 'bookmarks.sqlite');
    logger = { warn: vi.fn(), error: vi.fn() };
  });

  afterEach(async () => {
    for (const repository of opened.splice(0)) repository.close();
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('guarda favoritos e pastas em ordem e lembra depois de reabrir (CA-01, CA-03)', () => {
    const first = open();
    const folder = first.createFolder(null, '  Leitura  ');
    first.add({ parentId: null, title: 'A', url: 'https://a.example/' });
    first.add({ parentId: folder, title: '', url: 'https://b.example/' });
    expect(first.isBookmarked('https://a.example/')).toBe(true);
    first.close();

    const second = open();
    expect(second.list()).toEqual([
      { id: 1, parentId: null, kind: 'folder', title: 'Leitura', url: null },
      { id: 2, parentId: null, kind: 'bookmark', title: 'A', url: 'https://a.example/' },
      // Sem título, o endereço vira o título.
      {
        id: 3,
        parentId: 1,
        kind: 'bookmark',
        title: 'https://b.example/',
        url: 'https://b.example/',
      },
    ]);
    expect(second.isBookmarked('https://b.example/')).toBe(true);
    expect(second.isBookmarked('https://c.example/')).toBe(false);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('a revisão muda a cada gravação e não muda ao ler (FEAT-162, CA-03)', () => {
    const repository = open();
    const seen = [repository.revision];
    const folder = repository.createFolder(null, 'Pasta');
    seen.push(repository.revision);
    const id = repository.add({ parentId: null, title: 'A', url: 'https://a.example/' });
    seen.push(repository.revision);
    repository.rename(folder ?? 0, 'Outra');
    seen.push(repository.revision);
    repository.move(id ?? 0, folder);
    seen.push(repository.revision);
    repository.list();
    repository.isBookmarked('https://a.example/');
    expect(repository.revision).toBe(seen.at(-1));
    repository.removeUrl('https://a.example/');
    seen.push(repository.revision);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('desfavoritar tira a URL de todas as pastas (CA-02)', () => {
    const bookmarks = open();
    const folder = bookmarks.createFolder(null, 'P');
    bookmarks.add({ parentId: null, title: 'A', url: 'https://a.example/' });
    bookmarks.add({ parentId: folder, title: 'A de novo', url: 'https://a.example/' });
    bookmarks.removeUrl('https://a.example/');
    expect(bookmarks.isBookmarked('https://a.example/')).toBe(false);
    expect(shape(bookmarks)).toEqual([[1, null, 'P']]);
  });

  it('renomeia, move e não deixa uma pasta entrar nela mesma (CA-04)', () => {
    const bookmarks = open();
    const outer = bookmarks.createFolder(null, 'Fora');
    const inner = bookmarks.createFolder(outer, 'Dentro');
    const item = bookmarks.add({ parentId: null, title: 'A', url: 'https://a.example/' });
    if (outer === null || inner === null || item === null) throw new Error('faltou id');

    bookmarks.rename(item, 'Novo nome');
    bookmarks.rename(item, '   ');
    bookmarks.move(item, inner);
    bookmarks.move(outer, inner);
    bookmarks.move(outer, outer);
    bookmarks.move(item, item);
    expect(shape(bookmarks)).toEqual([
      [1, null, 'Fora'],
      [2, 1, 'Dentro'],
      [3, 2, 'Novo nome'],
    ]);

    bookmarks.move(item, null);
    expect(shape(bookmarks)).toContainEqual([3, null, 'Novo nome']);
  });

  it('apagar uma pasta apaga o que há nela, inclusive a estrela (CA-04)', () => {
    const bookmarks = open();
    const outer = bookmarks.createFolder(null, 'Fora');
    const inner = bookmarks.createFolder(outer, 'Dentro');
    bookmarks.add({ parentId: inner, title: 'A', url: 'https://a.example/' });
    bookmarks.add({ parentId: null, title: 'B', url: 'https://b.example/' });
    if (outer === null) throw new Error('faltou id');

    bookmarks.remove(outer);
    expect(shape(bookmarks)).toEqual([[4, null, 'B']]);
    expect(bookmarks.isBookmarked('https://a.example/')).toBe(false);
    expect(bookmarks.isBookmarked('https://b.example/')).toBe(true);
  });

  it('sugere favoritos pelo título ou endereço, nunca pastas (FEAT-021)', () => {
    const bookmarks = open();
    bookmarks.createFolder(null, 'Gatos');
    bookmarks.add({ parentId: null, title: 'Fotos de gatos', url: 'https://fotos.example/' });
    bookmarks.add({ parentId: null, title: 'Outro', url: 'https://gatos.example/' });
    expect(bookmarks.suggest('gatos', 5).map(({ url }) => url)).toEqual([
      'https://gatos.example/',
      'https://fotos.example/',
    ]);
    expect(bookmarks.suggest('', 5)).toEqual([]);
  });

  it('não cria nada numa pasta que não existe ou que é um favorito', () => {
    const bookmarks = open();
    const item = bookmarks.add({ parentId: null, title: 'A', url: 'https://a.example/' });
    expect(bookmarks.add({ parentId: 99, title: 'X', url: 'https://x.example/' })).toBeNull();
    expect(bookmarks.createFolder(item, 'Y')).toBeNull();
    expect(bookmarks.list()).toHaveLength(1);
  });

  it('importa a árvore numa pasta nova da raiz (CA-05)', () => {
    const bookmarks = open();
    bookmarks.add({ parentId: null, title: 'Já tinha', url: 'https://a.example/' });
    const imported = bookmarks.importTree('Importados', [
      {
        kind: 'folder',
        title: 'Barra',
        children: [{ kind: 'bookmark', title: 'B', url: 'https://b.example/' }],
      },
      { kind: 'bookmark', title: 'C', url: 'https://c.example/' },
    ]);
    expect(imported).toBe(3);
    expect(shape(bookmarks)).toEqual([
      [1, null, 'Já tinha'],
      [2, null, 'Importados'],
      [3, 2, 'Barra'],
      [5, 2, 'C'],
      [4, 3, 'B'],
    ]);
    expect(bookmarks.isBookmarked('https://b.example/')).toBe(true);
  });

  it('sem conseguir abrir o arquivo, registra o erro e segue sem favoritos', async () => {
    await fs.mkdir(path, { recursive: true });
    const bookmarks = open();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(bookmarks.add({ parentId: null, title: 'A', url: 'https://a.example/' })).toBeNull();
    expect(bookmarks.importTree('X', [])).toBe(0);
    expect(bookmarks.list()).toEqual([]);
    expect(bookmarks.isBookmarked('https://a.example/')).toBe(false);
  });

  it('arquivo corrompido não derruba o navegador: registra e segue sem favoritos', async () => {
    await fs.mkdir(join(directory, 'perfil'));
    await fs.writeFile(path, 'lixo no lugar do banco '.repeat(200));
    const bookmarks = open();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(bookmarks.list()).toEqual([]);
    expect(bookmarks.add({ parentId: null, title: 'A', url: 'https://a.example/' })).toBeNull();
  });

  it('depois de fechar, nada é gravado e nada lança', () => {
    const bookmarks = open();
    bookmarks.add({ parentId: null, title: 'A', url: 'https://a.example/' });
    bookmarks.close();
    expect(bookmarks.add({ parentId: null, title: 'B', url: 'https://b.example/' })).toBeNull();
    expect(bookmarks.isBookmarked('https://a.example/')).toBe(false);
    expect(logger.error).not.toHaveBeenCalled();
    expect(open().isBookmarked('https://a.example/')).toBe(true);
  });
});
