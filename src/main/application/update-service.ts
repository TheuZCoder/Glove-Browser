import type { UpdateStatus } from '../../contracts/settings';
import type { Logger } from './ports';

/** Quem fala com o servidor de atualizações (no Electron, o `electron-updater`). */
export type Updater = {
  /** Confere, e baixa se houver versão nova. Rejeita quando a rede ou o servidor falham. */
  check(): Promise<void>;
  /** Avisa as mudanças de situação vindas do próprio atualizador. */
  onStatus(listener: (status: UpdateStatus) => void): void;
};

export type UpdateServiceOptions = {
  /** `null` fora do app instalado (desenvolvimento, testes): nada é conferido. */
  updater: Updater | null;
  enabled: () => boolean;
  /** Agora não (modo jogo, FEAT-151): a checagem vencida espera `firstDelayMs` e tenta de novo. */
  postponed?: () => boolean;
  onChange: () => void;
  logger: Logger;
  /** Espera depois de abrir, para a primeira checagem não disputar a partida. */
  firstDelayMs: number;
  intervalMs: number;
};

/**
 * Atualização automática (FEAT-027, D-10, RF-UPD-03): confere logo depois de abrir e a cada
 * `intervalMs`, só com a opção ligada. Baixada a versão nova, para de conferir; ela é instalada
 * quando o Glove fecha.
 */
export class UpdateService {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private current: UpdateStatus;

  constructor(private readonly options: UpdateServiceOptions) {
    this.current = options.updater ? 'idle' : 'unsupported';
  }

  get status(): UpdateStatus {
    if (this.current === 'unsupported' || this.current === 'ready') return this.current;
    return this.options.enabled() ? this.current : 'off';
  }

  start(): void {
    this.options.updater?.onStatus((status) => {
      this.setStatus(status);
    });
    this.reschedule();
  }

  /** A opção mudou: liga ou desliga as checagens. */
  reschedule(): void {
    this.cancel();
    if (!this.options.updater || this.current === 'ready' || !this.options.enabled()) return;
    this.next(this.options.firstDelayMs);
  }

  stop(): void {
    this.cancel();
  }

  private next(delay: number): void {
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run();
    }, delay);
    this.timer.unref();
  }

  private async run(): Promise<void> {
    const updater = this.options.updater;
    if (!updater || !this.options.enabled() || this.current === 'ready') return;
    if (this.options.postponed?.() === true) {
      this.next(this.options.firstDelayMs);
      return;
    }
    try {
      await updater.check();
    } catch (error) {
      // Sem detalhes no log: a mensagem do atualizador pode trazer endereços e caminhos.
      this.options.logger.warn(
        `Glove: não foi possível conferir atualizações (${error instanceof Error ? error.name : 'erro'}).`,
      );
      this.setStatus('error');
    }
    // Lido por método: o estado pode ter virado `ready` durante a espera.
    if (!this.isReady() && this.options.enabled() && this.timer === null) {
      this.next(this.options.intervalMs);
    }
  }

  private isReady(): boolean {
    return this.current === 'ready';
  }

  private setStatus(status: UpdateStatus): void {
    if (status === this.current) return;
    this.current = status;
    if (status === 'ready') this.cancel();
    this.options.onChange();
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
