import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { BookmarkSourceId } from '../../../contracts/bookmarks';
import {
  firefoxBookmarkTree,
  firefoxDefaultProfile,
  parseChromiumBookmarks,
  sourceLocations,
  type FirefoxBookmarkRow,
  type SourceLocation,
} from '../../domain/bookmarks/browser-import';
import type { ParseResult } from '../../domain/bookmarks/netscape-html';
import { GloveFailure } from '../../domain/glove-failure';

/** Arquivos maiores que isto não são lidos (o `places.sqlite` também guarda o histórico). */
const MAX_SOURCE_BYTES = 200 * 1024 * 1024;

/** O `places.sqlite` do perfil padrão do Firefox; `null` se não há perfil com favoritos. */
function firefoxPlaces(firefoxDirectory: string): string | null {
  const ini = join(firefoxDirectory, 'profiles.ini');
  if (!existsSync(ini)) return null;
  const profile = firefoxDefaultProfile(readFileSync(ini, 'utf8'));
  if (!profile) return null;
  const directory =
    profile.relative || !isAbsolute(profile.path)
      ? join(firefoxDirectory, profile.path)
      : profile.path;
  const places = join(directory, 'places.sqlite');
  return existsSync(places) ? places : null;
}

function fileOf(location: SourceLocation): string | null {
  if (location.family === 'firefox') return firefoxPlaces(location.path);
  return existsSync(location.path) ? location.path : null;
}

/** Navegadores com favoritos neste computador, sem repetir (FEAT-036). */
export function findBookmarkSources(
  platform: string,
  home: string,
): { id: BookmarkSourceId; location: SourceLocation }[] {
  const found = new Map<BookmarkSourceId, SourceLocation>();
  for (const location of sourceLocations(platform, home)) {
    if (found.has(location.id)) continue;
    try {
      if (fileOf(location) !== null) found.set(location.id, location);
    } catch {
      // Pasta sem permissão ou `profiles.ini` ilegível: esse navegador não aparece.
    }
  }
  return [...found].map(([id, location]) => ({ id, location }));
}

const FIREFOX_QUERY = `SELECT b.id AS id, b.parent AS parent, b.type AS type, b.title AS title,
  b.guid AS guid, p.url AS url
  FROM moz_bookmarks b LEFT JOIN moz_places p ON p.id = b.fk
  ORDER BY b.parent, b.position`;

/**
 * Lê os favoritos do Firefox numa cópia do banco: o Firefox aberto trava o original, e o
 * Glove nunca escreve nele. A cópia leva o `-wal`, para trazer o que ainda não foi gravado.
 */
function readFirefox(places: string): ParseResult {
  const work = mkdtempSync(join(tmpdir(), 'glove-firefox-'));
  try {
    const copy = join(work, 'places.sqlite');
    copyFileSync(places, copy);
    if (existsSync(`${places}-wal`)) copyFileSync(`${places}-wal`, `${copy}-wal`);
    const database = new DatabaseSync(copy);
    try {
      const rows = database.prepare(FIREFOX_QUERY).all() as unknown as FirefoxBookmarkRow[];
      return firefoxBookmarkTree(rows);
    } finally {
      database.close();
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** Lê os favoritos do navegador encontrado em `location`. */
export function readBrowserBookmarks(location: SourceLocation): ParseResult {
  const file = fileOf(location);
  if (file === null) {
    throw new GloveFailure('INVALID_INPUT', 'Os favoritos desse navegador não foram encontrados.');
  }
  if (statSync(file).size > MAX_SOURCE_BYTES) {
    throw new GloveFailure('INVALID_INPUT', 'O arquivo de favoritos é grande demais.');
  }
  try {
    if (location.family === 'firefox') return readFirefox(file);
    return parseChromiumBookmarks(JSON.parse(readFileSync(file, 'utf8')) as unknown);
  } catch (error) {
    if (error instanceof GloveFailure) throw error;
    throw new GloveFailure('INVALID_INPUT', 'Não foi possível ler os favoritos desse navegador.');
  }
}
