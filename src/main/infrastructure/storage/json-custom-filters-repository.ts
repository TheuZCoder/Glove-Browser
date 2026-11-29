import { mkdir, rename, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import * as v from 'valibot';
import {
  MAX_CUSTOM_LISTS,
  MAX_CUSTOM_RULES_LENGTH,
  MAX_LIST_URL_LENGTH,
} from '../../../contracts/custom-filters';
import type { CustomFiltersRepository, Logger, StoredCustomFilters } from '../../application/ports';
import { MAX_CUSTOM_LIST_BYTES } from '../../domain/blocker/custom-filters';

const FILE_VERSION = 1;

const contentSchema = v.object({
  rules: v.pipe(v.string(), v.maxLength(MAX_CUSTOM_RULES_LENGTH)),
  lists: v.pipe(
    v.array(
      v.object({
        url: v.pipe(v.string(), v.maxLength(MAX_LIST_URL_LENGTH), v.startsWith('https://')),
        text: v.pipe(v.string(), v.maxLength(MAX_CUSTOM_LIST_BYTES)),
        ruleCount: v.pipe(v.number(), v.integer(), v.minValue(0)),
        updatedAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
        updateFailed: v.boolean(),
      }),
    ),
    v.maxLength(MAX_CUSTOM_LISTS),
  ),
});

const fileSchema = v.object({ version: v.literal(FILE_VERSION), ...contentSchema.entries });

const EMPTY: StoredCustomFilters = { rules: '', lists: [] };

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Regras e listas personalizadas em JSON (FEAT-032), com gravação atômica. */
export class JsonCustomFiltersRepository implements CustomFiltersRepository {
  constructor(
    private readonly filePath: string,
    private readonly logger: Logger,
  ) {}

  /** Síncrono: roda uma vez na partida e só se o usuário já criou regras. */
  load(): StoredCustomFilters {
    let content: string;
    try {
      content = readFileSync(this.filePath, 'utf8');
    } catch (error) {
      if (!isMissingFile(error)) {
        this.logger.error('Glove: não foi possível ler as regras personalizadas.', error);
      }
      return EMPTY;
    }
    try {
      const { rules, lists } = v.parse(fileSchema, JSON.parse(content));
      return { rules, lists };
    } catch {
      this.logger.warn('Glove: regras personalizadas corrompidas; seguindo sem elas.');
      return EMPTY;
    }
  }

  async save(filters: StoredCustomFilters): Promise<void> {
    const temporaryPath = `${this.filePath}.${String(process.pid)}.tmp`;
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(temporaryPath, JSON.stringify({ version: FILE_VERSION, ...filters }));
    await rename(temporaryPath, this.filePath);
  }

  parse(raw: unknown): StoredCustomFilters | null {
    const parsed = v.safeParse(contentSchema, raw);
    return parsed.success ? { rules: parsed.output.rules, lists: parsed.output.lists } : null;
  }
}
