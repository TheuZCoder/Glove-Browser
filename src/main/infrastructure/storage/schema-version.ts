import type { DatabaseSync } from 'node:sqlite';

/**
 * Marca o banco com a versão do esquema deste Glove, sem nunca baixar a marca. Um banco criado
 * por um Glove mais novo continua dizendo a versão dele: se o usuário voltar a uma versão antiga
 * e depois atualizar de novo, a migração não roda duas vezes por cima do que já foi migrado.
 */
export function markSchemaVersion(database: DatabaseSync, version: number): void {
  const row = database.prepare('PRAGMA user_version').get() as
    { user_version?: unknown } | undefined;
  const current = typeof row?.user_version === 'number' ? row.user_version : 0;
  if (current < version) database.exec(`PRAGMA user_version = ${String(version)}`);
}
