import { describe, expect, it, vi } from 'vitest';
import { loadEngine, type StoredEngine } from './engine-source';

const stored = (updatedAt: number | Error, engine: string | Error): StoredEngine<string> => ({
  updatedAt: () =>
    updatedAt instanceof Error ? Promise.reject(updatedAt) : Promise.resolve(updatedAt),
  load: vi.fn(() => (engine instanceof Error ? Promise.reject(engine) : Promise.resolve(engine))),
});
const missing = () => stored(new Error('ENOENT'), new Error('ENOENT'));
const download = () => vi.fn(() => Promise.resolve({ engine: 'baixado', updatedAt: 99 }));

describe('loadEngine', () => {
  it('CA-01: sem cache e sem rede, usa as listas embutidas', async () => {
    const fetchLists = download();
    await expect(
      loadEngine({
        stored: [missing(), stored(5, 'embutido')],
        download: fetchLists,
        allowDownload: true,
      }),
    ).resolves.toEqual({ engine: 'embutido', updatedAt: 5 });
    expect(fetchLists).not.toHaveBeenCalled();
  });

  it('prefere o arquivo mais recente, seja o cache ou o embutido', async () => {
    const sources = { download: download(), allowDownload: true };
    await expect(
      loadEngine({ ...sources, stored: [stored(9, 'cache'), stored(5, 'embutido')] }),
    ).resolves.toEqual({ engine: 'cache', updatedAt: 9 });
    await expect(
      loadEngine({ ...sources, stored: [stored(3, 'cache'), stored(5, 'embutido')] }),
    ).resolves.toEqual({ engine: 'embutido', updatedAt: 5 });
  });

  it('CA-05: cache corrompido ou de outra versão cai para o embutido', async () => {
    await expect(
      loadEngine({
        stored: [stored(9, new Error('engine version mismatch')), stored(5, 'embutido')],
        download: download(),
        allowDownload: true,
      }),
    ).resolves.toEqual({ engine: 'embutido', updatedAt: 5 });
  });

  it('baixa quando nenhum arquivo serve e a atualização está ligada', async () => {
    await expect(
      loadEngine({ stored: [missing(), missing()], download: download(), allowDownload: true }),
    ).resolves.toEqual({ engine: 'baixado', updatedAt: 99 });
  });

  it('CA-04: com a atualização desligada, não baixa e informa o motivo', async () => {
    const fetchLists = download();
    await expect(
      loadEngine({ stored: [missing()], download: fetchLists, allowDownload: false }),
    ).rejects.toThrow(/atualização está desligada/);
    expect(fetchLists).not.toHaveBeenCalled();
  });
});
