import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import {
  HISTORY_PAGE_SIZE,
  type HistoryEntry,
  type HistorySearchInput,
  type HistorySearchResult,
} from '../../../contracts/history';
import type { HistoryRepository, Logger } from '../../application/ports';
import { siteOf } from '../../domain/blocker/site';
import { HISTORY_RETENTION_MS } from '../../domain/history';
import { matchAll } from './text-match';
import { markSchemaVersion } from './schema-version';

const SCHEMA_VERSION = 1;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS pages (
    id INTEGER PRIMARY KEY,
    url TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL DEFAULT '',
    last_visit INTEGER NOT NULL,
    visit_count INTEGER NOT NULL DEFAULT 1
  );
  CREATE INDEX IF NOT EXISTS pages_last_visit ON pages (last_visit);
`;

type Statements = {
  visit: StatementSync;
  title: StatementSync;
  remove: StatementSync;
};

type Row = { id: number; url: string; title: string; last_visit: number };

export type SqliteHistoryOptions = {
  path: string;
  logger: Logger;
  now: () => number;
};

/**
 * Histórico num arquivo SQLite, com o `node:sqlite` que já vem no Node do Electron (ADR-0012).
 * As chamadas são síncronas e curtas (uma linha por visita). Se o arquivo não abrir ou
 * uma gravação falhar, o erro vai para o log e o navegador segue funcionando sem histórico.
 */
export class SqliteHistoryRepository implements HistoryRepository {
  private database: DatabaseSync | null = null;
  private statements: Statements | null = null;

  constructor(private readonly options: SqliteHistoryOptions) {
    let database: DatabaseSync | undefined;
    try {
      mkdirSync(dirname(options.path), { recursive: true });
      database = new DatabaseSync(options.path);
      database.exec('PRAGMA journal_mode = WAL');
      database.exec('PRAGMA synchronous = NORMAL');
      // Cache de no máximo 512 KiB (o padrão é 2 MiB): as consultas são poucas e pequenas.
      database.exec('PRAGMA cache_size = -512');
      // Páginas apagadas são sobrescritas no arquivo, não só marcadas como livres.
      database.exec('PRAGMA secure_delete = ON');
      database.exec(SCHEMA);
      // Para apagar por site (FEAT-023) com a mesma regra do bloqueador e das permissões.
      database.function('glove_site', { deterministic: true }, (url) =>
        typeof url === 'string' ? siteOf(url) : null,
      );
      markSchemaVersion(database, SCHEMA_VERSION);
      database
        .prepare('DELETE FROM pages WHERE last_visit < ?')
        .run(options.now() - HISTORY_RETENTION_MS);
      this.statements = {
        visit: database.prepare(`
          INSERT INTO pages (url, last_visit) VALUES (?, ?)
          ON CONFLICT (url) DO UPDATE SET
            last_visit = MAX(last_visit, excluded.last_visit),
            visit_count = visit_count + 1
        `),
        title: database.prepare('UPDATE pages SET title = ? WHERE url = ?'),
        remove: database.prepare('DELETE FROM pages WHERE id = ?'),
      };
      this.database = database;
    } catch (error) {
      // Um arquivo que abriu mas não é um banco válido ficaria preso (no Windows, nem apaga).
      database?.close();
      options.logger.error('Glove: não foi possível abrir o histórico; seguindo sem ele.', error);
    }
  }

  recordVisit(url: string, visitedAt: number): void {
    this.write((statements) => statements.visit.run(url, visitedAt));
  }

  updateTitle(url: string, title: string): void {
    this.write((statements) => statements.title.run(title, url));
  }

  search({ query, before }: HistorySearchInput): HistorySearchResult {
    const database = this.database;
    if (!database) return { entries: [], hasMore: false };
    const match = matchAll(query);
    const conditions = match.where ? [match.where] : [];
    const parameters: (string | number)[] = [...match.parameters];
    if (before !== null) {
      conditions.push('last_visit < ?');
      parameters.push(before);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    try {
      const rows = database
        .prepare(
          `SELECT id, url, title, last_visit FROM pages ${where}
           ORDER BY last_visit DESC, id DESC LIMIT ?`,
        )
        .all(...parameters, HISTORY_PAGE_SIZE + 1) as Row[];
      const entries: HistoryEntry[] = rows.slice(0, HISTORY_PAGE_SIZE).map((row) => ({
        id: row.id,
        url: row.url,
        title: row.title,
        visitedAt: row.last_visit,
      }));
      return { entries, hasMore: rows.length > HISTORY_PAGE_SIZE };
    } catch (error) {
      this.options.logger.error('Glove: falha ao buscar no histórico.', error);
      return { entries: [], hasMore: false };
    }
  }

  suggest(text: string, limit: number): { url: string; title: string }[] {
    const database = this.database;
    const { where, parameters } = matchAll(text);
    if (!database || parameters.length === 0) return [];
    try {
      return database
        .prepare(
          `SELECT url, title FROM pages WHERE ${where}
           ORDER BY visit_count DESC, last_visit DESC LIMIT ?`,
        )
        .all(...parameters, limit) as { url: string; title: string }[];
    } catch (error) {
      this.options.logger.error('Glove: falha ao buscar sugestões no histórico.', error);
      return [];
    }
  }

  remove(id: number): void {
    this.write((statements) => statements.remove.run(id));
  }

  clear(): void {
    const database = this.database;
    if (!database) return;
    try {
      database.exec('DELETE FROM pages');
      // Tira do disco o que foi apagado: o diário (WAL) e as páginas livres do arquivo.
      database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      database.exec('VACUUM');
    } catch (error) {
      this.options.logger.error('Glove: falha ao apagar o histórico.', error);
    }
  }

  removeMatching({ since, site }: { since: number | null; site: string | null }): void {
    if (since === null && site === null) {
      this.clear();
      return;
    }
    const database = this.database;
    if (!database) return;
    try {
      database
        .prepare(
          `DELETE FROM pages
           WHERE (?1 IS NULL OR last_visit >= ?1) AND (?2 IS NULL OR glove_site(url) = ?2)`,
        )
        .run(since, site);
      database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    } catch (error) {
      this.options.logger.error('Glove: falha ao apagar o histórico.', error);
    }
  }

  originsOf(site: string, limit: number): string[] {
    const database = this.database;
    if (!database) return [];
    try {
      const rows = database
        .prepare('SELECT url FROM pages WHERE glove_site(url) = ?')
        .all(site) as { url: string }[];
      const origins = new Set<string>();
      for (const { url } of rows) {
        if (origins.size >= limit) break;
        origins.add(new URL(url).origin);
      }
      return [...origins];
    } catch (error) {
      this.options.logger.error('Glove: falha ao ler o histórico.', error);
      return [];
    }
  }

  close(): void {
    const database = this.database;
    this.database = null;
    this.statements = null;
    try {
      database?.close();
    } catch (error) {
      this.options.logger.error('Glove: falha ao fechar o histórico.', error);
    }
  }

  private write(run: (statements: Statements) => unknown): void {
    if (!this.statements) return;
    try {
      run(this.statements);
    } catch (error) {
      this.options.logger.error('Glove: falha ao gravar no histórico.', error);
    }
  }
}
