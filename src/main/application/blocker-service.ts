import type { BlockCategory } from '../../contracts/block-count';
import type { BlockerState } from '../../contracts/browser-state';
import { EMPTY_BLOCK_COUNT, recordBlock } from '../domain/blocker/block-counter';
import { isExempt, toggleException, type SiteExceptions } from '../domain/blocker/site-exceptions';
import type { ContentBlocker, Logger } from './ports';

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
  };
  private initialization: Promise<void> | null = null;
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

  start(enabled: boolean, exceptions: SiteExceptions = []): void {
    this.state.enabled = enabled;
    this.setExceptions(exceptions);
    this.initialization = this.initialize();
  }

  /** Liga ou desliga a proteção só neste site e devolve a nova lista. */
  toggleSite(site: string): SiteExceptions {
    this.setExceptions(toggleException(this.state.exceptions, site));
    this.onChange();
    return this.state.exceptions;
  }

  /** Resolve quando a navegação pode seguir: bloqueador desligado, pronto ou com falha. */
  async settled(): Promise<void> {
    if (this.state.enabled && this.initialization) await this.initialization;
  }

  recordBlocked(category: BlockCategory): void {
    this.state.sessionBlocked = recordBlock(this.state.sessionBlocked, category);
  }

  setEnabled(enabled: boolean): void {
    this.state.enabled = enabled;
    if (this.state.ready) this.blocker.setEnabled(enabled);
    this.onChange();
  }

  private setExceptions(exceptions: SiteExceptions): void {
    this.state.exceptions = exceptions;
    this.exemptSites = new Set(exceptions);
  }

  private async initialize(): Promise<void> {
    try {
      await this.blocker.initialize();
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
