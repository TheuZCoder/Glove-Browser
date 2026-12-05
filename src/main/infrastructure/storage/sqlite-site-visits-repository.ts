import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Logger } from '../../application/ports';
import type { SiteVisits } from '../../application/forgotten-site-cleanup';
import { dayOf } from '../../domain/forgotten-sites/forgotten-sites';
import { markSchemaVersion } from './schema-version';

const SCHEMA_VERSION = 1;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS visits (
    site TEXT PRIMARY KEY,
    last_day INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS cleanups (
    month TEXT PRIMARY KEY,
    sites INTEGER NOT NULL
  ) WITHOUT ROWID;
`;

export type SqliteSiteVisitsOptions = { path: string; logger: Logger };

/**
 * O dia da última visita a cada site das janelas normais, para a faxina (FEAT-108). Só o
 * domínio registrável e o dia, sem endereço nem hora; fica fora do histórico, que o usuário pode
 * apagar sem que a faxina perca a conta. Se o arquivo não abrir, a faxina não roda.
 */
export class SqliteSiteVisitsRepository implements SiteVisits {
  private database: DatabaseSync | null = null;

  constructor(private readonly options: SqliteSiteVisitsOptions) {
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
      this.database = database;
    } catch (error) {
      database?.close();
      options.logger.error('Glove: não foi possível abrir as visitas da faxina.', error);
    }
  }

  get isOpen(): boolean {
    return this.database !== null;
  }

  record(site: string, day: number): void {
    this.run('gravar uma visita', (database) => {
      database
        .prepare(
          `INSERT INTO visits (site, last_day) VALUES (?, ?)
           ON CONFLICT (site) DO UPDATE SET last_day = MAX(last_day, excluded.last_day)`,
        )
        .run(site, day);
    });
  }

  /** Só entra o site que ainda não tem dia: o que apareceu agora começa a contar hoje. */
  recordFirstSeen(sites: readonly string[], day: number): void {
    this.run('gravar sites novos', (database) => {
      const insert = database.prepare(
        'INSERT INTO visits (site, last_day) VALUES (?, ?) ON CONFLICT (site) DO NOTHING',
      );
      database.exec('BEGIN');
      for (const site of sites) insert.run(site, day);
      database.exec('COMMIT');
    });
  }

  lastVisits(): Map<string, number> {
    const rows =
      this.run('ler as visitas', (database) =>
        database.prepare('SELECT site, last_day FROM visits').all(),
      ) ?? [];
    return new Map(
      (rows as { site: string; last_day: number }[]).map(({ site, last_day }) => [site, last_day]),
    );
  }

  forget(sites: readonly string[], month: string): void {
    if (sites.length === 0) return;
    this.run('apagar visitas', (database) => {
      const remove = database.prepare('DELETE FROM visits WHERE site = ?');
      database.exec('BEGIN');
      for (const site of sites) remove.run(site);
      database
        .prepare(
          `INSERT INTO cleanups (month, sites) VALUES (?, ?)
           ON CONFLICT (month) DO UPDATE SET sites = sites + excluded.sites`,
        )
        .run(month, sites.length);
      database.prepare('DELETE FROM cleanups WHERE month < ?').run(month);
      database.exec('COMMIT');
    });
  }

  cleanedIn(month: string): number {
    const row = this.run('ler a faxina do mês', (database) =>
      database.prepare('SELECT sites FROM cleanups WHERE month = ?').get(month),
    ) as { sites?: number } | undefined;
    return row?.sites ?? 0;
  }

  /** "Limpar dados de navegação": as visitas do período (ou do site) saem com o histórico. */
  removeMatching({ since, site }: { since: number | null; site: string | null }): void {
    this.run('apagar visitas', (database) => {
      database
        .prepare(
          `DELETE FROM visits WHERE (?1 IS NULL OR last_day >= ?1) AND (?2 IS NULL OR site = ?2)`,
        )
        .run(since === null ? null : dayOf(since), site);
      database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    });
  }

  close(): void {
    const database = this.database;
    this.database = null;
    try {
      database?.close();
    } catch (error) {
      this.options.logger.error('Glove: falha ao fechar as visitas da faxina.', error);
    }
  }

  private run<T>(what: string, work: (database: DatabaseSync) => T): T | undefined {
    const database = this.database;
    if (!database) return undefined;
    try {
      return work(database);
    } catch (error) {
      if (database.isTransaction) database.exec('ROLLBACK');
      this.options.logger.error(`Glove: falha ao ${what} da faxina.`, error);
      return undefined;
    }
  }
}
