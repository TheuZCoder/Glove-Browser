import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BUNDLED_FILES, bundledEngine, cachedEngine, writeAtomically } from './engine-files';

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe('arquivos do motor de bloqueio', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'glove-engine-'));
  });
  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('grava o cache sem deixar temporário e lê de volta com a data do arquivo', async () => {
    const path = join(directory, 'cache', 'engine.bin');
    await writeAtomically(path, new TextEncoder().encode('motor'));
    const cache = cachedEngine(path, decode);
    await expect(cache.load()).resolves.toBe('motor');
    expect(Math.abs((await cache.updatedAt()) - Date.now())).toBeLessThan(60_000);
    expect(await fs.readdir(join(directory, 'cache'))).toEqual(['engine.bin']);
  });

  it('rejeita quando o cache não existe', async () => {
    await expect(cachedEngine(join(directory, 'nada.bin'), decode).updatedAt()).rejects.toThrow();
  });

  it('lê o motor embutido com a data do manifesto do build', async () => {
    await fs.writeFile(join(directory, BUNDLED_FILES.engine), 'embutido');
    await fs.writeFile(
      join(directory, BUNDLED_FILES.manifest),
      JSON.stringify({ builtAt: '2026-11-16T00:00:00.000Z' }),
    );
    const bundled = bundledEngine(directory, BUNDLED_FILES.engine, decode);
    await expect(bundled.updatedAt()).resolves.toBe(Date.UTC(2026, 10, 16));
    await expect(bundled.load()).resolves.toBe('embutido');
  });

  it.each(['{}', '{"builtAt":"ontem"}', 'lixo'])('rejeita manifesto inválido: %s', async (text) => {
    await fs.writeFile(join(directory, BUNDLED_FILES.manifest), text);
    await expect(
      bundledEngine(directory, BUNDLED_FILES.engine, decode).updatedAt(),
    ).rejects.toThrow();
  });
});
