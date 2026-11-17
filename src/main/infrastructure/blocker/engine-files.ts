import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import type { StoredEngine } from './engine-source';

/** Nomes dos arquivos gerados por `scripts/build-filter-engines.mjs` e empacotados no app. */
export const BUNDLED_FILES = {
  engine: 'adblock-engine.bin',
  trackerEngine: 'tracker-engine.bin',
  manifest: 'filters.json',
} as const;

type Deserialize<E> = (bytes: Uint8Array) => E;

/** Motor salvo pela última atualização. A data das listas é a de modificação do arquivo. */
export function cachedEngine<E>(path: string, deserialize: Deserialize<E>): StoredEngine<E> {
  return {
    updatedAt: async () => (await fs.stat(path)).mtimeMs,
    load: async () => deserialize(await fs.readFile(path)),
  };
}

/**
 * Motor embutido no instalador. A data vem do manifesto gerado no build, porque a data de
 * modificação do arquivo instalado é a da instalação, não a das listas.
 */
export function bundledEngine<E>(
  directory: string,
  file: string,
  deserialize: Deserialize<E>,
): StoredEngine<E> {
  return {
    updatedAt: async () => {
      const manifest: unknown = JSON.parse(
        await fs.readFile(join(directory, BUNDLED_FILES.manifest), 'utf8'),
      );
      const builtAt =
        typeof manifest === 'object' && manifest !== null && 'builtAt' in manifest
          ? Date.parse(String(manifest.builtAt))
          : Number.NaN;
      if (Number.isNaN(builtAt)) throw new Error('Manifesto das listas embutidas inválido.');
      return builtAt;
    },
    load: async () => deserialize(await fs.readFile(join(directory, file))),
  };
}

/** Grava em arquivo temporário e renomeia: uma queda no meio não deixa um motor pela metade. */
export async function writeAtomically(path: string, bytes: Uint8Array): Promise<void> {
  const temporaryPath = `${path}.${process.pid}.tmp`;
  await fs.mkdir(dirname(path), { recursive: true });
  await fs.writeFile(temporaryPath, bytes);
  await fs.rename(temporaryPath, path);
}
