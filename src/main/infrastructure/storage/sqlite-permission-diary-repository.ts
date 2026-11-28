import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type { PermissionUse } from '../../../contracts/permission-diary';
import { isOneOf } from '../../../contracts/guards';
import { PERMISSION_KINDS } from '../../../contracts/permissions';
import type { Logger, PermissionDiaryRepository } from '../../application/ports';
import { PERMISSION_DIARY_WINDOW_MS } from '../../domain/permissions/permission-diary';
import { markSchemaVersion } from './schema-version';

const SCHEMA_VERSION = 1;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS uses (
    site TEXT NOT NULL,
    kind TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS uses_ended_at ON uses (ended_at);
`;

type Statements = { insert: StatementSync; list: StatementSync };
type Row = { site: string; kind: string; started_at: number; ended_at: number };

export type SqlitePermissionDiaryOptions = { path: string; logger: Logger; now: () => number };

/**
 * Diário de permissões num SQLite próprio (FEAT-062, ADR-0012): site, permissão, início e fim.
 * Nada de endereço nem de conteúdo. O que passa de 30 dias sai ao abrir. Se o arquivo não
 * abrir, o navegador segue sem o diário.
 */
export class SqlitePermissionDiaryRepository implements PermissionDiaryRepository {
  private database: DatabaseSync | null = null;
  private statements: Statements | null = null;

  constructor(private readonly options: SqlitePermissionDiaryOptions) {
    let database: DatabaseSync | undefined;
    try {
      mkdirSync(dirname(options.path), { recursive: true });
      database = new DatabaseSync(options.path);
      database.exec('PRAGMA journal_mode = WAL');
      database.exec('PRAGMA synchronous = NORMAL');
      database.exec('PRAGMA cache_size = -128');
      database.exec('PRAGMA secure_delete = ON');
      database.exec(SCHEMA);
      markSchemaVersion(database, SCHEMA_VERSION);
      database
        .prepare('DELETE FROM uses WHERE ended_at < ?')
        .run(options.now() - PERMISSION_DIARY_WINDOW_MS);
      this.statements = {
        insert: database.prepare(
          'INSERT INTO uses (site, kind, started_at, ended_at) VALUES (?, ?, ?, ?)',
        ),
        list: database.prepare(`
          SELECT site, kind, started_at, ended_at FROM uses WHERE ended_at >= ?
          ORDER BY started_at DESC, site, kind LIMIT ?
        `),
      };
      this.database = database;
    } catch (error) {
      // Um arquivo que abriu mas não é um banco válido ficaria preso (no Windows, nem apaga).
      database?.close();
      options.logger.error(
        'Glove: não foi possível abrir o diário de permissões; seguindo sem ele.',
        error,
      );
    }
  }

  record(uses: readonly (PermissionUse & { endedAt: number })[]): void {
    const { database, statements } = this;
    if (!database || !statements || uses.length === 0) return;
    try {
      database.exec('BEGIN');
      for (const { site, kind, startedAt, endedAt } of uses) {
        statements.insert.run(site, kind, startedAt, endedAt);
      }
      database.exec('COMMIT');
    } catch (error) {
      if (database.isTransaction) database.exec('ROLLBACK');
      this.options.logger.error('Glove: falha ao gravar o diário de permissões.', error);
    }
  }

  list(since: number, limit: number): PermissionUse[] {
    const statements = this.statements;
    if (!statements) return [];
    try {
      const rows = statements.list.all(since, limit) as Row[];
      return rows.flatMap(({ site, kind, started_at, ended_at }) =>
        // Uma permissão que deixou de existir numa versão nova não quebra a leitura.
        isOneOf(PERMISSION_KINDS, kind)
          ? [{ site, kind, startedAt: started_at, endedAt: ended_at }]
          : [],
      );
    } catch (error) {
      this.options.logger.error('Glove: falha ao ler o diário de permissões.', error);
      return [];
    }
  }

  removeMatching({ since, site }: { since: number | null; site: string | null }): void {
    const database = this.database;
    if (!database) return;
    try {
      database
        .prepare(
          `DELETE FROM uses
           WHERE (?1 IS NULL OR ended_at >= ?1) AND (?2 IS NULL OR site = ?2)`,
        )
        .run(since, site);
      database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      if (since === null && site === null) database.exec('VACUUM');
    } catch (error) {
      this.options.logger.error('Glove: falha ao apagar o diário de permissões.', error);
    }
  }

  close(): void {
    const database = this.database;
    this.database = null;
    this.statements = null;
    try {
      database?.close();
    } catch (error) {
      this.options.logger.error('Glove: falha ao fechar o diário de permissões.', error);
    }
  }
}
