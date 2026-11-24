/** Um motor já serializado em disco: o cache da última atualização ou o embutido no instalador. */
export type StoredEngine<E> = {
  /** Data das listas (ms desde 1970). Rejeita se o arquivo não existe. */
  updatedAt(): Promise<number>;
  /** Rejeita se o arquivo está corrompido ou é de outra versão do motor. */
  load(): Promise<E>;
};

export type LoadedEngine<E> = { engine: E; updatedAt: number };

export type EngineSources<E> = {
  stored: StoredEngine<E>[];
  download(): Promise<LoadedEngine<E>>;
  allowDownload: boolean;
};

/**
 * Escolhe de onde o motor de bloqueio vem (FEAT-003): o arquivo mais recente entre os que
 * existem e carregam; se nenhum servir, a rede, mas só quando o usuário permite. Assim o
 * navegador protege sem rede no primeiro uso e nunca faz requisição com a atualização desligada.
 */
export async function loadEngine<E>(sources: EngineSources<E>): Promise<LoadedEngine<E>> {
  const dated = await Promise.all(
    sources.stored.map(async (stored) => {
      try {
        return { stored, updatedAt: await stored.updatedAt() };
      } catch {
        return null;
      }
    }),
  );
  const candidates = dated
    .filter((entry) => entry !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  for (const { stored, updatedAt } of candidates) {
    try {
      return { engine: await stored.load(), updatedAt };
    } catch {
      // Corrompido ou de outra versão do motor: tenta a próxima fonte.
    }
  }
  if (!sources.allowDownload) {
    throw new Error('Não há listas de filtros neste computador e a atualização está desligada.');
  }
  return sources.download();
}
