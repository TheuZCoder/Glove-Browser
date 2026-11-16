import type { BlockCategory } from '../../contracts/block-count';
import type { BlockerState } from '../../contracts/browser-state';
import { EMPTY_BLOCK_COUNT, recordBlock } from '../domain/blocker/block-counter';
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
  };
  private initialization: Promise<void> | null = null;

  constructor(
    private readonly blocker: ContentBlocker,
    private readonly logger: Logger,
    private readonly onChange: () => void,
  ) {}

  snapshot(): BlockerState {
    return { ...this.state };
  }

  start(enabled: boolean): void {
    this.state.enabled = enabled;
    this.initialization = this.initialize();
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
