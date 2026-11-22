import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../application/ports';
import { JsonSessionRepository } from './json-session-repository';

describe('JsonSessionRepository', () => {
  let directory: string;
  let filePath: string;
  let logger: Logger;

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'glove-session-'));
    filePath = join(directory, 'perfil', 'session.json');
    logger = { warn: vi.fn(), error: vi.fn() };
  });

  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('sem arquivo, nenhuma janela e nenhum erro', () => {
    expect(new JsonSessionRepository(filePath, logger).load()).toEqual([]);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('grava, lê de volta e apaga, sem deixar arquivo temporário', async () => {
    const windows = [{ tabs: [{ url: 'https://a.example/', title: 'A' }], active: 0 }];
    const repository = new JsonSessionRepository(filePath, logger);
    repository.save(windows);
    expect(new JsonSessionRepository(filePath, logger).load()).toEqual(windows);
    expect(await fs.readdir(join(directory, 'perfil'))).toEqual(['session.json']);
    repository.remove();
    expect(repository.load()).toEqual([]);
  });

  it('arquivo corrompido vira aviso e nenhuma janela', async () => {
    await fs.mkdir(join(directory, 'perfil'));
    await fs.writeFile(filePath, '{ corrompido');
    expect(new JsonSessionRepository(filePath, logger).load()).toEqual([]);
    expect(logger.warn).toHaveBeenCalledOnce();
  });
});
