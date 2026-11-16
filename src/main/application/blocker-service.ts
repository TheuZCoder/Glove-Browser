import type { BlockCategory } from '../../contracts/block-count';
import type { BlockerState } from '../../contracts/browser-state';
import { EMPTY_BLOCK_COUNT, recordBlock } from '../domain/blocker/block-counter';
import { isFilterUpdateDue } from '../domain/blocker/filter-updates';
import { isExempt, toggleException, type SiteExceptions } from '../domain/blocker/site-exceptions';
import type { ContentBlocker, FilterLists, Logger } from './ports';

/** Quanto a navegação espera pelo motor antes de seguir sem ele (FEAT-003, CA-06). */
export const NAVIGATION_WAIT_MS = 8000;

export type BlockerStartOptions = {
  enabled: boolean;
  exceptions: SiteExceptions;
  filterUpdatesEnabled: boolean;
};

/**
 * Estado honesto do bloqueador (RF-ADB-06): só se declara pronto depois que o motor carregou,
 * e informa o erro quando não carregou, em vez de anunciar "protegido".
 */
export class BlockerService {
  private state: BlockerState = {
    enabled: true,
    ready: false,
    error: null,
    sessionBlocked: EMPTY_BLOCK_COUNT,
    exceptions: [],
    filters: { updatedAt: null, updatesEnabled: true, updateFailed: false },
  };
  private initialization: Promise<void> | null = null;
  private updating = false;
  private filtersUpdatedAt: number | null = null;
  /** Mesma lista de `state.exceptions`, em `Set`: é consultada a cada requisição. */
  private exemptSites = new Set<string>();

  constructor(
    private readonly blocker: ContentBlocker,
    private readonly logger: Logger,
    private readonly onChange: () => void,
  ) {
    blocker.setExemption((documentUrl) => isExempt(this.exemptSites, documentUrl));
  }

  snapshot(): BlockerState {
    return { ...this.state };
  }

  start(options: BlockerStartOptions): void {
    this.state.enabled = options.enabled;
    this.state.filters = { ...this.state.filters, updatesEnabled: options.filterUpdatesEnabled };
    this.setExceptions(options.exceptions);
    this.initialization = this.initialize();
  }

  /**
   * Resolve quando a navegação pode seguir: bloqueador desligado, pronto, com falha ou demorando
   * demais. No último caso a página abre sem proteção e o estado continua "Iniciando".
   */
  async settled(): Promise<void> {
    if (!this.state.enabled || !this.initialization) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, NAVIGATION_WAIT_MS);
    });
    await Promise.race([this.initialization, timeout]);
    clearTimeout(timer);
  }

  recordBlocked(category: BlockCategory): void {
    this.state.sessionBlocked = recordBlock(this.state.sessionBlocked, category);
  }

  setEnabled(enabled: boolean): void {
    this.state.enabled = enabled;
    if (this.state.ready) this.blocker.setEnabled(enabled);
    this.onChange();
  }

  /** Liga ou desliga a proteção só neste site e devolve a nova lista. */
  toggleSite(site: string): SiteExceptions {
    this.setExceptions(toggleException(this.state.exceptions, site));
    this.onChange();
    return this.state.exceptions;
  }

  setFilterUpdates(enabled: boolean): void {
    this.state.filters = { ...this.state.filters, updatesEnabled: enabled };
    // Sem listas embutidas nem cache, o motor só carrega quando o download é permitido.
    if (enabled && !this.state.ready && this.state.error !== null) {
      this.state.error = null;
      this.initialization = this.initialize();
    }
    this.onChange();
  }

  /**
   * Baixa listas novas se as atuais venceram (FEAT-003). Nunca rejeita: se falhar, as listas
   * atuais continuam valendo e o estado informa a falha. Não roda duas vezes ao mesmo tempo
   * nem antes de o motor carregar.
   */
  async updateFiltersIfDue(now: number): Promise<void> {
    const { updatesEnabled } = this.state.filters;
    const due = isFilterUpdateDue({
      enabled: updatesEnabled,
      updatedAt: this.filtersUpdatedAt,
      now,
    });
    if (!this.state.ready || this.updating || !due) return;
    this.updating = true;
    try {
      this.useFilters(await this.blocker.update());
      // O motor novo entra na sessão ligado ou desligado conforme o estado de agora.
      this.blocker.setEnabled(this.state.enabled);
    } catch (error) {
      this.state.filters = { ...this.state.filters, updateFailed: true };
      this.logger.error('Glove: falha ao atualizar as listas de filtros.', error);
    } finally {
      this.updating = false;
    }
    this.onChange();
  }

  private setExceptions(exceptions: SiteExceptions): void {
    this.state.exceptions = exceptions;
    this.exemptSites = new Set(exceptions);
  }

  private useFilters(lists: FilterLists): void {
    this.filtersUpdatedAt = lists.updatedAt;
    this.state.filters = {
      ...this.state.filters,
      updatedAt: new Date(lists.updatedAt).toISOString(),
      updateFailed: false,
    };
  }

  private async initialize(): Promise<void> {
    try {
      const allowDownload = this.state.filters.updatesEnabled;
      this.useFilters(await this.blocker.initialize({ allowDownload }));
      if (this.state.enabled) this.blocker.setEnabled(true);
      this.state = { ...this.state, ready: true, error: null };
    } catch (error) {
      this.state = {
        ...this.state,
        ready: false,
        error: error instanceof Error ? error.message : 'Não foi possível carregar os filtros.',
      };
      this.logger.error('Glove: falha ao inicializar o bloqueador.', error);
    }
    this.onChange();
  }
}
