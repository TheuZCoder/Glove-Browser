import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MAX_BOOKMARK_TITLE_LENGTH, type BookmarkNode } from '../../../contracts/bookmarks';
import type { BookmarkRepository, Logger } from '../../application/ports';
import type { ImportedBookmark } from '../../domain/bookmarks/netscape-html';
import { matchAll } from './text-match';
import { markSchemaVersion } from './schema-version';

const SCHEMA_VERSION = 1;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS nodes (
    id INTEGER PRIMARY KEY,
    parent_id INTEGER REFERENCES nodes (id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('folder', 'bookmark')),
    title TEXT NOT NULL,
    url TEXT,
    position INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS nodes_parent ON nodes (parent_id, position);
`;

type Row = {
  id: number;
  parent_id: number | null;
  kind: 'folder' | 'bookmark';
  title: string;
  url: string | null;
};

export type SqliteBookmarkOptions = {
  path: string;
  logger: Logger;
  now: () => number;
};

const cleanTitle = (title: string) => title.trim().slice(0, MAX_BOOKMARK_TITLE_LENGTH);

/**
 * Favoritos num arquivo SQLite próprio (ADR-0012). As URLs favoritadas ficam também num mapa
 * em memória, para a estrela da barra de endereço não consultar o disco a cada atualização.
 * Isso custa um texto por favorito; a árvore inteira só é lida quando a página abre.
 */
export class SqliteBookmarkRepository implements BookmarkRepository {
  private database: DatabaseSync | null = null;
  /** Quantos favoritos cada URL tem: pode haver o mesmo endereço em duas pastas. */
  private readonly urls = new Map<string, number>();
  private changes = 0;

  constructor(private readonly options: SqliteBookmarkOptions) {
    let database: DatabaseSync | undefined;
    try {
      mkdirSync(dirname(options.path), { recursive: true });
      database = new DatabaseSync(options.path);
      database.exec('PRAGMA journal_mode = WAL');
      database.exec('PRAGMA synchronous = NORMAL');
      database.exec('PRAGMA cache_size = -256');
      database.exec('PRAGMA foreign_keys = ON');
      database.exec('PRAGMA secure_delete = ON');
      database.exec(SCHEMA);
      markSchemaVersion(database, SCHEMA_VERSION);
      const rows = database
        .prepare("SELECT url FROM nodes WHERE kind = 'bookmark' AND url IS NOT NULL")
        .all() as { url: string }[];
      for (const { url } of rows) this.count(url, 1);
      this.database = database;
    } catch (error) {
      // Um arquivo que abriu mas não é um banco válido ficaria preso (no Windows, nem apaga).
      database?.close();
      options.logger.error('Glove: não foi possível abrir os favoritos; seguindo sem eles.', error);
    }
  }

  list(): BookmarkNode[] {
    const rows = this.read(
      (database) =>
        database
          .prepare('SELECT id, parent_id, kind, title, url FROM nodes ORDER BY parent_id, position')
          .all() as Row[],
      [],
    );
    return rows.map((row) => ({
      id: row.id,
      parentId: row.parent_id,
      kind: row.kind,
      title: row.title,
      url: row.url,
    }));
  }

  /**
   * Muda a cada gravação (FEAT-162): a barra de favoritos só lê a lista de novo quando ele muda,
   * em vez de receber a árvore a cada atualização do estado.
   */
  get revision(): number {
    return this.changes;
  }

  isBookmarked(url: string): boolean {
    return this.urls.has(url);
  }

  suggest(text: string, limit: number): { url: string; title: string }[] {
    const { where, parameters } = matchAll(text);
    if (parameters.length === 0) return [];
    return this.read(
      (database) =>
        database
          .prepare(
            `SELECT url, title FROM nodes WHERE kind = 'bookmark' AND ${where}
             ORDER BY created_at DESC, id DESC LIMIT ?`,
          )
          .all(...parameters, limit) as { url: string; title: string }[],
      [],
    );
  }

  add({ parentId, title, url }: { parentId: number | null; title: string; url: string }) {
    const id = this.insert(parentId, 'bookmark', cleanTitle(title) || url, url);
    if (id !== null) this.count(url, 1);
    return id;
  }

  removeUrl(url: string): void {
    this.write((database) => {
      database.prepare("DELETE FROM nodes WHERE kind = 'bookmark' AND url = ?").run(url);
      this.urls.delete(url);
    });
  }

  createFolder(parentId: number | null, title: string): number | null {
    return this.insert(parentId, 'folder', cleanTitle(title), null);
  }

  rename(id: number, title: string): void {
    const clean = cleanTitle(title);
    if (!clean) return;
    this.write((database) => {
      database.prepare('UPDATE nodes SET title = ? WHERE id = ?').run(clean, id);
    });
  }

  move(id: number, parentId: number | null): void {
    this.write((database) => {
      if (parentId !== null && !this.isFolder(database, parentId)) return;
      // Uma pasta não pode ir para dentro dela mesma nem de uma pasta que ela contém.
      for (let at: number | null = parentId; at !== null; at = this.parentOf(database, at)) {
        if (at === id) return;
      }
      database
        .prepare('UPDATE nodes SET parent_id = ?, position = ? WHERE id = ?')
        .run(parentId, this.nextPosition(database, parentId), id);
    });
  }

  remove(id: number): void {
    this.write((database) => {
      database.exec('BEGIN');
      try {
        // As URLs que saem com a pasta precisam sair também do mapa em memória.
        const removed = database
          .prepare(
            `WITH RECURSIVE tree (id) AS (
               SELECT ? UNION ALL SELECT nodes.id FROM nodes JOIN tree ON nodes.parent_id = tree.id
             )
             SELECT url FROM nodes WHERE id IN tree AND kind = 'bookmark' AND url IS NOT NULL`,
          )
          .all(id) as { url: string }[];
        database.prepare('DELETE FROM nodes WHERE id = ?').run(id);
        database.exec('COMMIT');
        for (const { url } of removed) this.count(url, -1);
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    });
  }

  importTree(folderTitle: string, items: readonly ImportedBookmark[]): number {
    let imported = 0;
    this.write((database) => {
      const now = this.options.now();
      const insert = database.prepare(
        'INSERT INTO nodes (parent_id, kind, title, url, position, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      );
      const added: string[] = [];
      const insertAll = (parentId: number, children: readonly ImportedBookmark[]) => {
        children.forEach((item, position) => {
          if (item.kind === 'folder') {
            const { lastInsertRowid } = insert.run(
              parentId,
              'folder',
              cleanTitle(item.title),
              null,
              position,
              now,
            );
            imported++;
            insertAll(Number(lastInsertRowid), item.children);
          } else {
            insert.run(parentId, 'bookmark', cleanTitle(item.title), item.url, position, now);
            added.push(item.url);
            imported++;
          }
        });
      };
      database.exec('BEGIN');
      try {
        const { lastInsertRowid } = insert.run(
          null,
          'folder',
          cleanTitle(folderTitle),
          null,
          this.nextPosition(database, null),
          now,
        );
        insertAll(Number(lastInsertRowid), items);
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        imported = 0;
        throw error;
      }
      for (const url of added) this.count(url, 1);
    });
    return imported;
  }

  close(): void {
    const database = this.database;
    this.database = null;
    this.urls.clear();
    try {
      database?.close();
    } catch (error) {
      this.options.logger.error('Glove: falha ao fechar os favoritos.', error);
    }
  }

  private insert(
    parentId: number | null,
    kind: 'folder' | 'bookmark',
    title: string,
    url: string | null,
  ): number | null {
    let id: number | null = null;
    this.write((database) => {
      if (parentId !== null && !this.isFolder(database, parentId)) return;
      const { lastInsertRowid } = database
        .prepare(
          'INSERT INTO nodes (parent_id, kind, title, url, position, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(parentId, kind, title, url, this.nextPosition(database, parentId), this.options.now());
      id = Number(lastInsertRowid);
    });
    return id;
  }

  private isFolder(database: DatabaseSync, id: number): boolean {
    const row = database.prepare('SELECT kind FROM nodes WHERE id = ?').get(id) as
      { kind: string } | undefined;
    return row?.kind === 'folder';
  }

  private parentOf(database: DatabaseSync, id: number): number | null {
    const row = database.prepare('SELECT parent_id FROM nodes WHERE id = ?').get(id) as
      { parent_id: number | null } | undefined;
    return row?.parent_id ?? null;
  }

  private nextPosition(database: DatabaseSync, parentId: number | null): number {
    const row = database
      .prepare('SELECT COALESCE(MAX(position) + 1, 0) AS next FROM nodes WHERE parent_id IS ?')
      .get(parentId) as { next: number };
    return row.next;
  }

  private count(url: string, delta: 1 | -1): void {
    const next = (this.urls.get(url) ?? 0) + delta;
    if (next > 0) this.urls.set(url, next);
    else this.urls.delete(url);
  }

  private read<T>(run: (database: DatabaseSync) => T, fallback: T): T {
    if (!this.database) return fallback;
    try {
      return run(this.database);
    } catch (error) {
      this.options.logger.error('Glove: falha ao ler os favoritos.', error);
      return fallback;
    }
  }

  private write(run: (database: DatabaseSync) => void): void {
    if (!this.database) return;
    try {
      run(this.database);
    } catch (error) {
      this.options.logger.error('Glove: falha ao gravar os favoritos.', error);
    } finally {
      this.changes++;
    }
  }
}
