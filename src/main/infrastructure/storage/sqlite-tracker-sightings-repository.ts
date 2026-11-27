import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type { TrackerSighting } from '../../../contracts/trackers';
import type { Logger, TrackerSightingsRepository } from '../../application/ports';
import {
  TRACKER_RECENT_SITES,
  TRACKER_REPORT_LIMIT,
  TRACKER_RETENTION_MS,
} from '../../domain/trackers/tracker-map';
import { markSchemaVersion } from './schema-version';

const SCHEMA_VERSION = 1;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS sightings (
    tracker TEXT NOT NULL,
    site TEXT NOT NULL,
    last_seen INTEGER NOT NULL,
    PRIMARY KEY (tracker, site)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS sightings_last_seen ON sightings (last_seen);
`;

type Statements = { upsert: StatementSync; top: StatementSync; recent: StatementSync };

export type SqliteTrackerSightingsOptions = { path: string; logger: Logger; now: () => number };

/**
 * Pares domínio barrado × site num SQLite próprio (FEAT-056, ADR-0012). Só domínios, sem
 * endereço nem data de cada visita: a última vez basta para o relatório da semana. O que passa
 * de 30 dias sai ao abrir. Se o arquivo não abrir, o navegador segue sem o relatório.
 */
export class SqliteTrackerSightingsRepository implements TrackerSightingsRepository {
  private database: DatabaseSync | null = null;
  private statements: Statements | null = null;

  constructor(private readonly options: SqliteTrackerSightingsOptions) {
    let database: DatabaseSync | undefined;
    try {
      mkdirSync(dirname(options.path), { recursive: true });
      database = new DatabaseSync(options.path);
      database.exec('PRAGMA journal_mode = WAL');
      database.exec('PRAGMA synchronous = NORMAL');
      database.exec('PRAGMA cache_size = -256');
      database.exec('PRAGMA secure_delete = ON');
      database.exec(SCHEMA);
      markSchemaVersion(database, SCHEMA_VERSION);
      database
        .prepare('DELETE FROM sightings WHERE last_seen < ?')
        .run(options.now() - TRACKER_RETENTION_MS);
      this.statements = {
        upsert: database.prepare(`
          INSERT INTO sightings (tracker, site, last_seen) VALUES (?, ?, ?)
          ON CONFLICT (tracker, site) DO UPDATE SET
            last_seen = MAX(last_seen, excluded.last_seen)
        `),
        top: database.prepare(`
          SELECT tracker, COUNT(*) AS sites, MAX(last_seen) AS last_seen FROM sightings
          WHERE last_seen >= ? GROUP BY tracker
          ORDER BY sites DESC, last_seen DESC, tracker LIMIT ?
        `),
        recent: database.prepare(`
          SELECT site FROM sightings WHERE tracker = ? AND last_seen >= ?
          ORDER BY last_seen DESC, site LIMIT ?
        `),
      };
      this.database = database;
    } catch (error) {
      // Um arquivo que abriu mas não é um banco válido ficaria preso (no Windows, nem apaga).
      database?.close();
      options.logger.error(
        'Glove: não foi possível abrir "Quem te segue"; seguindo sem ele.',
        error,
      );
    }
  }

  record(sightings: readonly { tracker: string; site: string; seenAt: number }[]): void {
    const { database, statements } = this;
    if (!database || !statements) return;
    try {
      database.exec('BEGIN');
      for (const { tracker, site, seenAt } of sightings) {
        statements.upsert.run(tracker, site, seenAt);
      }
      database.exec('COMMIT');
    } catch (error) {
      if (database.isTransaction) database.exec('ROLLBACK');
      this.options.logger.error('Glove: falha ao gravar "Quem te segue".', error);
    }
  }

  report(since: number): TrackerSighting[] {
    const statements = this.statements;
    if (!statements) return [];
    try {
      const rows = statements.top.all(since, TRACKER_REPORT_LIMIT) as {
        tracker: string;
        sites: number;
        last_seen: number;
      }[];
      return rows.map(({ tracker, sites, last_seen }) => ({
        tracker,
        sites,
        lastSeen: last_seen,
        recentSites: (
          statements.recent.all(tracker, since, TRACKER_RECENT_SITES) as { site: string }[]
        ).map(({ site }) => site),
      }));
    } catch (error) {
      this.options.logger.error('Glove: falha ao ler "Quem te segue".', error);
      return [];
    }
  }

  removeMatching({ since, site }: { since: number | null; site: string | null }): void {
    const database = this.database;
    if (!database) return;
    try {
      database
        .prepare(
          `DELETE FROM sightings
           WHERE (?1 IS NULL OR last_seen >= ?1) AND (?2 IS NULL OR site = ?2)`,
        )
        .run(since, site);
      database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      if (since === null && site === null) database.exec('VACUUM');
    } catch (error) {
      this.options.logger.error('Glove: falha ao apagar "Quem te segue".', error);
    }
  }

  close(): void {
    const database = this.database;
    this.database = null;
    this.statements = null;
    try {
      database?.close();
    } catch (error) {
      this.options.logger.error('Glove: falha ao fechar "Quem te segue".', error);
    }
  }
}
