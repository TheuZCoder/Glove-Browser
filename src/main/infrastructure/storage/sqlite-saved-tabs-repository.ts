import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SavedTab, SavedTabGroup } from '../../../contracts/saved-tabs';
import type { Logger } from '../../application/ports';
import type { TabToSave } from '../../domain/saved-tabs/saved-tabs';
import { markSchemaVersion } from './schema-version';

const SCHEMA_VERSION = 1;

const SCHEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS saved_groups (
    id INTEGER PRIMARY KEY,
    saved_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS saved_tabs (
    id INTEGER PRIMARY KEY,
    group_id INTEGER NOT NULL REFERENCES saved_groups (id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    url TEXT NOT NULL,
    title TEXT NOT NULL,
    favicon TEXT
  );
  CREATE INDEX IF NOT EXISTS saved_tabs_group ON saved_tabs (group_id, position);
`;

type TabRow = {
  id: number;
  group_id: number;
  saved_at: number;
  url: string;
  title: string;
  favicon: string | null;
};

export type SqliteSavedTabsOptions = { path: string; logger: Logger };

/**
 * As abas guardadas das janelas normais (FEAT-120). Lido só quando a página das abas guardadas
 * abre; nada fica na memória. Se o arquivo não abrir, "Guardar" não fecha nada.
 */
export class SqliteSavedTabsRepository {
  private database: DatabaseSync | null = null;

  constructor(private readonly options: SqliteSavedTabsOptions) {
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
      options.logger.error('Glove: não foi possível abrir as abas guardadas.', error);
    }
  }

  get isOpen(): boolean {
    return this.database !== null;
  }

  /** Grava as abas num grupo novo; devolve quantas entraram (0 se o banco falhou). */
  save(tabs: readonly TabToSave[], savedAt: number): number {
    if (tabs.length === 0) return 0;
    return (
      this.run('guardar abas', (database) => {
        database.exec('BEGIN');
        const { lastInsertRowid } = database
          .prepare('INSERT INTO saved_groups (saved_at) VALUES (?)')
          .run(savedAt);
        const insert = database.prepare(
          'INSERT INTO saved_tabs (group_id, position, url, title, favicon) VALUES (?, ?, ?, ?, ?)',
        );
        tabs.forEach(({ url, title, favicon }, position) => {
          insert.run(lastInsertRowid, position, url, title, favicon);
        });
        database.exec('COMMIT');
        return tabs.length;
      }) ?? 0
    );
  }

  /** Os grupos, do mais novo ao mais velho, com as abas na ordem em que estavam. */
  list(): SavedTabGroup[] {
    const rows = (this.run('ler as abas guardadas', (database) =>
      database
        .prepare(
          `SELECT t.id, t.group_id, g.saved_at, t.url, t.title, t.favicon
           FROM saved_tabs t JOIN saved_groups g ON g.id = t.group_id
           ORDER BY g.saved_at DESC, g.id DESC, t.position`,
        )
        .all(),
    ) ?? []) as TabRow[];
    const groups: SavedTabGroup[] = [];
    for (const row of rows) {
      let group = groups.at(-1);
      if (group?.id !== row.group_id) {
        group = { id: row.group_id, savedAt: row.saved_at, tabs: [] };
        groups.push(group);
      }
      group.tabs.push({ id: row.id, url: row.url, title: row.title, favicon: row.favicon });
    }
    return groups;
  }

  /** Tira as abas da lista e devolve as que existiam, na ordem pedida. */
  take(ids: readonly number[]): SavedTab[] {
    return (
      this.run('abrir abas guardadas', (database) => {
        const read = database.prepare(
          'SELECT id, url, title, favicon FROM saved_tabs WHERE id = ?',
        );
        const found = ids
          .map((id) => read.get(id) as SavedTab | undefined)
          .filter((tab) => tab !== undefined);
        this.removeIn(
          database,
          found.map(({ id }) => id),
        );
        return found;
      }) ?? []
    );
  }

  remove(ids: readonly number[]): void {
    this.run('apagar abas guardadas', (database) => {
      this.removeIn(database, ids);
    });
  }

  close(): void {
    const database = this.database;
    this.database = null;
    try {
      database?.close();
    } catch (error) {
      this.options.logger.error('Glove: falha ao fechar as abas guardadas.', error);
    }
  }

  /** Grupo que fica sem abas sai junto. */
  private removeIn(database: DatabaseSync, ids: readonly number[]): void {
    const remove = database.prepare('DELETE FROM saved_tabs WHERE id = ?');
    database.exec('BEGIN');
    for (const id of ids) remove.run(id);
    database.exec(
      'DELETE FROM saved_groups WHERE id NOT IN (SELECT DISTINCT group_id FROM saved_tabs)',
    );
    database.exec('COMMIT');
  }

  private run<T>(what: string, work: (database: DatabaseSync) => T): T | undefined {
    const database = this.database;
    if (!database) return undefined;
    try {
      return work(database);
    } catch (error) {
      if (database.isTransaction) database.exec('ROLLBACK');
      this.options.logger.error(`Glove: falha ao ${what}.`, error);
      return undefined;
    }
  }
}
