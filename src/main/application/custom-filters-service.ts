import {
  MAX_CUSTOM_LISTS,
  MAX_CUSTOM_RULES_LENGTH,
  type CustomFilters,
} from '../../contracts/custom-filters';
import {
  CUSTOM_LIST_MAX_AGE_MS,
  isCustomListUrl,
  ruleLines,
} from '../domain/blocker/custom-filters';
import { GloveFailure } from '../domain/glove-failure';
import type {
  CustomFiltersRepository,
  CustomRuleEngine,
  Logger,
  StoredCustomFilters,
  StoredCustomList,
} from './ports';

export type CustomFiltersServiceOptions = {
  engine: CustomRuleEngine;
  store: CustomFiltersRepository;
  /** Baixa o texto de uma lista; rejeita em erro de rede, status ruim ou lista grande demais. */
  download: (url: string) => Promise<string>;
  logger: Logger;
  now?: () => number;
};

const INVALID_SHOWN = 3;

/**
 * Regras escritas pelo usuário e listas adicionadas por endereço (FEAT-032, RF-ADB-07). Uma
 * regra que o motor não entende é recusada com erro; numa lista baixada, as linhas que ele não
 * entende são só ignoradas, como fazem os outros bloqueadores.
 */
export class CustomFiltersService {
  private filters: StoredCustomFilters = { rules: '', lists: [] };
  private readonly now: () => number;

  constructor(private readonly options: CustomFiltersServiceOptions) {
    this.now = options.now ?? Date.now;
  }

  /** Lê o que ficou salvo e passa ao motor. Não usa a rede. */
  load(): void {
    this.filters = this.options.store.load();
    this.apply();
  }

  get(): CustomFilters {
    return {
      rules: this.filters.rules,
      ruleCount: ruleLines(this.filters.rules).length,
      lists: this.filters.lists.map(({ url, ruleCount, updatedAt, updateFailed }) => ({
        url,
        ruleCount,
        updatedAt: new Date(updatedAt).toISOString(),
        updateFailed,
      })),
    };
  }

  /** As regras e listas como estão no disco, para o backup (FEAT-111). */
  stored(): StoredCustomFilters {
    return this.filters;
  }

  /**
   * Troca tudo pelo que veio de um backup. As regras passam pela mesma conferência do motor;
   * as listas vêm com o texto baixado e valem sem rede.
   */
  async restore(raw: unknown): Promise<StoredCustomFilters> {
    const filters = this.options.store.parse(raw);
    if (!filters || this.options.engine.invalidRules(ruleLines(filters.rules)).length > 0) {
      throw new GloveFailure('INVALID_INPUT', 'As regras do backup não valem.');
    }
    await this.save(filters);
    return filters;
  }

  async setRules(text: string): Promise<CustomFilters> {
    if (text.length > MAX_CUSTOM_RULES_LENGTH) {
      throw new GloveFailure('INVALID_INPUT', 'As regras passam do tamanho máximo.');
    }
    const invalid = this.options.engine.invalidRules(ruleLines(text));
    if (invalid.length > 0) {
      const shown = invalid.slice(0, INVALID_SHOWN).join(', ');
      const more =
        invalid.length > INVALID_SHOWN ? ` e mais ${String(invalid.length - INVALID_SHOWN)}` : '';
      throw new GloveFailure(
        'INVALID_INPUT',
        `Regra que o bloqueador não entende: ${shown}${more}.`,
      );
    }
    await this.save({ ...this.filters, rules: text });
    return this.get();
  }

  async addList(address: string): Promise<CustomFilters> {
    const url = address.trim();
    if (!isCustomListUrl(url)) {
      throw new GloveFailure('INVALID_INPUT', 'Use um endereço https:// da lista.');
    }
    if (this.filters.lists.some((list) => list.url === url)) return this.get();
    if (this.filters.lists.length >= MAX_CUSTOM_LISTS) {
      throw new GloveFailure('INVALID_INPUT', `No máximo ${String(MAX_CUSTOM_LISTS)} listas.`);
    }
    const list = await this.fetchList(url);
    if (list.ruleCount === 0) {
      throw new GloveFailure('INVALID_INPUT', 'Esse endereço não tem regras de filtro.');
    }
    await this.save({ ...this.filters, lists: [...this.filters.lists, list] });
    return this.get();
  }

  async removeList(url: string): Promise<CustomFilters> {
    await this.save({
      ...this.filters,
      lists: this.filters.lists.filter((list) => list.url !== url),
    });
    return this.get();
  }

  /** Baixa de novo as listas com mais de um dia. Uma falha mantém as regras de antes. */
  async refreshIfDue(): Promise<void> {
    const due = this.filters.lists.filter(
      (list) => this.now() - list.updatedAt >= CUSTOM_LIST_MAX_AGE_MS,
    );
    if (due.length === 0) return;
    const fresh = new Map<string, StoredCustomList>();
    await Promise.all(
      due.map(async (list) => {
        try {
          fresh.set(list.url, await this.fetchList(list.url));
        } catch {
          // O endereço não vai para o log: pode identificar o usuário.
          this.options.logger.warn('Glove: uma lista personalizada não foi atualizada.');
          fresh.set(list.url, { ...list, updatedAt: this.now(), updateFailed: true });
        }
      }),
    );
    await this.save({
      ...this.filters,
      // Removida enquanto baixava, continua removida.
      lists: this.filters.lists.map((list) => fresh.get(list.url) ?? list),
    });
  }

  private async fetchList(url: string): Promise<StoredCustomList> {
    let text: string;
    try {
      text = await this.options.download(url);
    } catch {
      throw new GloveFailure('INVALID_INPUT', 'Não deu para baixar a lista. Confira o endereço.');
    }
    // Uma página HTML no lugar da lista viraria "regras" que casam com qualquer coisa.
    const lines = /^\s*</.test(text) ? [] : ruleLines(text);
    const invalid = new Set(this.options.engine.invalidRules(lines));
    return {
      url,
      text,
      ruleCount: lines.filter((line) => !invalid.has(line)).length,
      updatedAt: this.now(),
      updateFailed: false,
    };
  }

  private async save(filters: StoredCustomFilters): Promise<void> {
    this.filters = filters;
    this.apply();
    try {
      await this.options.store.save(filters);
    } catch (error) {
      this.options.logger.error('Glove: não foi possível salvar as regras personalizadas.', error);
      throw new GloveFailure(
        'PREFERENCES_WRITE_FAILED',
        'A mudança vale nesta sessão, mas não foi possível salvá-la para a próxima.',
      );
    }
  }

  private apply(): void {
    const lines = [
      ...ruleLines(this.filters.rules),
      ...this.filters.lists.flatMap((list) => ruleLines(list.text)),
    ];
    this.options.engine.setCustomRules(lines);
  }
}
