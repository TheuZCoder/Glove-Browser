import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Logger, SessionRepository } from '../../application/ports';
import {
  parseSavedSession,
  SAVED_SESSION_VERSION,
  type SavedWindow,
} from '../../domain/session/saved-session';

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Abas salvas em JSON (FEAT-024), com gravação atômica (arquivo temporário + rename). */
export class JsonSessionRepository implements SessionRepository {
  constructor(
    private readonly filePath: string,
    private readonly logger: Logger,
  ) {}

  load(): SavedWindow[] {
    let content: string;
    try {
      content = readFileSync(this.filePath, 'utf8');
    } catch (error) {
      if (!isMissingFile(error)) {
        this.logger.error('Glove: não foi possível ler as abas salvas.', error);
      }
      return [];
    }
    try {
      return parseSavedSession(JSON.parse(content));
    } catch {
      this.logger.warn('Glove: abas salvas corrompidas; abrindo sem elas.');
      return [];
    }
  }

  save(windows: readonly SavedWindow[]): void {
    const temporaryPath = `${this.filePath}.${String(process.pid)}.tmp`;
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(temporaryPath, JSON.stringify({ version: SAVED_SESSION_VERSION, windows }));
    renameSync(temporaryPath, this.filePath);
  }

  remove(): void {
    rmSync(this.filePath, { force: true });
  }
}
