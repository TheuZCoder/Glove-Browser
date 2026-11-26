import type { ClearOnExitSettings } from '../../contracts/clear-on-exit';
import type { Logger } from './ports';

/** Quanto o Glove espera a limpeza antes de fechar mesmo assim. */
export const EXIT_CLEANUP_TIMEOUT_MS = 5_000;

export type ExitCleanupOptions = {
  settings: () => ClearOnExitSettings;
  cleaner: { clearAllExcept(keepSites: readonly string[]): Promise<void> };
  /** Fecha os bancos (histórico, favoritos). Roda uma vez, depois da limpeza. */
  closeStorage: () => void;
  logger: Logger;
  timeoutMs?: number;
};

/**
 * Limpar ao sair (FEAT-046, D-20). O Glove pede para sair; se a opção está ligada, a saída
 * espera a limpeza (no máximo `timeoutMs`) e só então os bancos fecham. A limpeza roda uma vez
 * por execução: o segundo pedido de saída, depois dela, passa direto.
 */
export class ExitCleanup {
  private state: 'idle' | 'clearing' | 'done' = 'idle';
  private running: Promise<void> | null = null;
  private storageClosed = false;

  constructor(private readonly options: ExitCleanupOptions) {}

  /**
   * Chamado quando o Glove vai sair. `null`: pode sair agora. Uma promessa: a saída tem de
   * esperar por ela e então ser pedida de novo.
   */
  beforeExit(): Promise<void> | null {
    if (this.state === 'clearing') return this.running;
    if (this.state === 'idle' && this.options.settings().enabled) {
      this.state = 'clearing';
      this.running = this.clear().finally(() => {
        this.state = 'done';
      });
      return this.running;
    }
    this.closeStorage();
    return null;
  }

  private async clear(): Promise<void> {
    const { cleaner, settings, logger, timeoutMs = EXIT_CLEANUP_TIMEOUT_MS } = this.options;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<'timeout'>((done) => {
      timer = setTimeout(() => {
        done('timeout');
      }, timeoutMs);
    });
    try {
      const result = await Promise.race([cleaner.clearAllExcept(settings().keepSites), timeout]);
      if (result === 'timeout') logger.warn('Glove: a limpeza ao sair passou do tempo.');
    } catch (error) {
      logger.error('Glove: falha ao limpar os dados ao sair.', error);
    } finally {
      clearTimeout(timer);
    }
  }

  private closeStorage(): void {
    if (this.storageClosed) return;
    this.storageClosed = true;
    this.options.closeStorage();
  }
}
