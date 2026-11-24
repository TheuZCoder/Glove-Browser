import { promises as fs } from 'node:fs';
import { dirname } from 'node:path';
import type { Logger, PreferencesRepository } from '../../application/ports';
import { DEFAULT_PREFERENCES, parsePreferences, type Preferences } from '../../domain/preferences';

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Preferências em JSON versionado, com gravação atômica (arquivo temporário + rename). */
export class JsonPreferencesRepository implements PreferencesRepository {
  constructor(
    private readonly filePath: string,
    private readonly logger: Logger,
  ) {}

  async load(): Promise<Preferences> {
    let content: string;
    try {
      content = await fs.readFile(this.filePath, 'utf8');
    } catch (error) {
      if (isMissingFile(error)) return DEFAULT_PREFERENCES;
      this.logger.error('Glove: não foi possível ler as preferências; usando o padrão.', error);
      return DEFAULT_PREFERENCES;
    }

    let raw: unknown;
    try {
      raw = JSON.parse(content);
    } catch {
      raw = undefined;
    }
    const parsed = parsePreferences(raw);
    if (parsed.status === 'invalid') {
      this.logger.warn('Glove: preferências inválidas ou corrompidas; usando o padrão.');
    }
    return parsed.preferences;
  }

  async save(preferences: Preferences): Promise<void> {
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    await fs.mkdir(dirname(this.filePath), { recursive: true });
    await fs.writeFile(temporaryPath, `${JSON.stringify(preferences, null, 2)}\n`, 'utf8');
    await fs.rename(temporaryPath, this.filePath);
  }
}
