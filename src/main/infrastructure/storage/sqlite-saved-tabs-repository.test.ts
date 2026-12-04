import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SqliteSavedTabsRepository } from './sqlite-saved-tabs-repository';

const work = mkdtempSync(join(tmpdir(), 'glove-saved-tabs-'));
const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
let repositories: SqliteSavedTabsRepository[] = [];

function open(name = 'saved-tabs.sqlite') {
  const repository = new SqliteSavedTabsRepository({ path: join(work, name), logger });
  repositories.push(repository);
  return repository;
}

afterEach(() => {
  for (const repository of repositories) repository.close();
  repositories = [];
  rmSync(work, { recursive: true, force: true });
});

const tab = (name: string) => ({ url: `https://${name}.test/`, title: name, favicon: null });

describe('SqliteSavedTabsRepository (FEAT-120)', () => {
  it('guarda grupos e lista do mais novo, com as abas na ordem', () => {
    const repository = open();
    expect(repository.save([tab('a'), tab('b')], 1000)).toBe(2);
    expect(repository.save([tab('c')], 2000)).toBe(1);
    const groups = repository.list();
    expect(groups.map(({ savedAt }) => savedAt)).toEqual([2000, 1000]);
    expect(groups[1]?.tabs.map(({ title }) => title)).toEqual(['a', 'b']);
  });

  it('abrir tira da lista; o grupo vazio some', () => {
    const repository = open();
    repository.save([tab('a'), tab('b')], 1000);
    const ids = repository.list()[0]?.tabs.map(({ id }) => id) ?? [];
    expect(repository.take([ids[0] ?? -1, 999]).map(({ title }) => title)).toEqual(['a']);
    expect(repository.list()[0]?.tabs.map(({ title }) => title)).toEqual(['b']);
    repository.remove([ids[1] ?? -1]);
    expect(repository.list()).toEqual([]);
  });

  it('continua guardado depois de fechar e abrir', () => {
    open('p.sqlite').save([tab('a')], 1000);
    repositories[0]?.close();
    expect(open('p.sqlite').list()[0]?.tabs[0]?.url).toBe('https://a.test/');
  });

  it('nada para guardar não cria grupo', () => {
    const repository = open();
    expect(repository.save([], 1000)).toBe(0);
    expect(repository.list()).toEqual([]);
  });
});
