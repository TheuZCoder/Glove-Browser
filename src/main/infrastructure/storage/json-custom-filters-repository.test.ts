import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JsonCustomFiltersRepository } from './json-custom-filters-repository';

let directory: string;
let path: string;
const logger = { warn: vi.fn(), error: vi.fn() };

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'glove-custom-'));
  path = join(directory, 'custom-filters.json');
});
afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe('JsonCustomFiltersRepository', () => {
  it('sem arquivo, começa vazio', () => {
    expect(new JsonCustomFiltersRepository(path, logger).load()).toEqual({ rules: '', lists: [] });
  });

  it('grava e lê de volta', async () => {
    const repository = new JsonCustomFiltersRepository(path, logger);
    const filters = {
      rules: '||a.example^',
      lists: [
        {
          url: 'https://l.example/x.txt',
          text: '||b^',
          ruleCount: 1,
          updatedAt: 5,
          updateFailed: false,
        },
      ],
    };
    await repository.save(filters);
    expect(repository.load()).toEqual(filters);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ version: 1 });
  });

  it.each([
    ['JSON quebrado', '{'],
    [
      'lista em http',
      JSON.stringify({
        version: 1,
        rules: '',
        lists: [{ url: 'http://x', text: '', ruleCount: 0, updatedAt: 0, updateFailed: false }],
      }),
    ],
    ['versão desconhecida', JSON.stringify({ version: 9, rules: '', lists: [] })],
  ])('%s: segue sem regras e avisa', (_name, content) => {
    writeFileSync(path, content);
    expect(new JsonCustomFiltersRepository(path, logger).load()).toEqual({ rules: '', lists: [] });
    expect(logger.warn).toHaveBeenCalled();
  });

  it('sem conseguir ler o arquivo, registra o erro e segue sem regras', () => {
    mkdirSync(path);
    const errors = { warn: vi.fn(), error: vi.fn() };
    expect(new JsonCustomFiltersRepository(path, errors).load()).toEqual({ rules: '', lists: [] });
    expect(errors.error).toHaveBeenCalledOnce();
  });
});
