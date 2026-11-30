import type { TorState } from '../../contracts/tor';
import type { Logger } from './ports';

export type TorProcessEvents = {
  onProgress: (progress: number) => void;
  /** O processo terminou, por pedido ou por falha. */
  onExit: () => void;
};

/** O processo em execução; `stop` resolve quando ele terminou de fato (a porta está livre). */
export type TorProcess = { stop: () => Promise<void> };

/** Inicia o processo `tor` escutando em `socksPort`. */
export type TorLauncher = {
  launch: (socksPort: number, events: TorProcessEvents) => TorProcess;
};

export type TorServiceDependencies = {
  launcher: TorLauncher;
  /** Uma porta TCP livre em 127.0.0.1. */
  freePort: () => Promise<number>;
  onChange: () => void;
  logger: Logger;
};

const OFF: TorState = { status: 'off', progress: 0 };

/**
 * Processo `tor` compartilhado pelas janelas Tor (FEAT-035, ADR-0006). Só existe enquanto há
 * uma janela Tor aberta: a primeira o inicia, a última o encerra. A porta SOCKS é escolhida uma
 * vez e mantida até o fim, então tentar de novo depois de uma falha não muda o proxy das
 * sessões.
 */
export class TorService {
  private current: TorState = OFF;
  private users = 0;
  private port: Promise<number> | null = null;
  private process: TorProcess | null = null;
  private ready: Promise<void> = Promise.resolve();
  private settle: { resolve: () => void; reject: (error: Error) => void } | null = null;

  constructor(private readonly deps: TorServiceDependencies) {}

  get state(): TorState {
    return this.current;
  }

  /** Uma janela Tor abriu. Devolve a porta SOCKS que a sessão dela deve usar. */
  async acquire(): Promise<number> {
    this.users += 1;
    const pending = (this.port ??= this.deps.freePort());
    let port: number;
    try {
      port = await pending;
    } catch (error) {
      // A janela continua contada até fechar (`release`); a próxima tenta outra porta.
      if (this.port === pending) this.port = null;
      throw error;
    }
    // Todas as janelas fecharam durante a espera e outra abriu: o tor é dela, na porta dela.
    if (this.port !== pending) return port;
    if (this.users > 0 && this.process === null && this.current.status !== 'failed') {
      this.start(port);
    }
    return port;
  }

  /** Espera a conexão à rede Tor. Rejeita se o tor falhar. */
  whenReady(): Promise<void> {
    return this.ready;
  }

  /** Uma janela Tor fechou; a última encerra o processo. */
  release(): void {
    if (this.users === 0) return;
    this.users -= 1;
    if (this.users > 0) return;
    const running = this.process;
    this.process = null;
    this.port = null;
    this.settle?.reject(new Error('Tor encerrado'));
    this.settle = null;
    void running?.stop();
    this.update(OFF);
  }

  /** Depois de uma falha, tenta de novo na mesma porta. */
  async retry(): Promise<void> {
    if (this.users === 0 || this.current.status !== 'failed' || this.port === null) return;
    this.start(await this.port);
  }

  /**
   * Nova identidade (FEAT-116): encerra o tor e, depois que ele terminou, sobe outro na mesma
   * porta. Cada processo nasce com uma pasta de dados vazia, então os circuitos e o nó de
   * entrada são novos. As sessões das janelas não mudam de proxy.
   */
  async renew(): Promise<void> {
    if (this.users === 0 || this.port === null) return;
    const pending = this.port;
    const running = this.process;
    // O `onExit` do processo antigo deixa de contar: ele não vira falha.
    this.process = null;
    this.settle?.reject(new Error('Tor reiniciado'));
    this.settle = null;
    this.update({ status: 'starting', progress: 0 });
    const [port] = await Promise.all([pending, running?.stop()]);
    // Todas as janelas fecharam, ou uma janela nova já subiu o tor, durante a espera.
    if (this.users === 0 || this.port !== pending || this.isRunning()) return;
    this.start(port);
  }

  private isRunning(): boolean {
    return this.process !== null;
  }

  private start(port: number): void {
    this.ready = new Promise<void>((resolve, reject) => {
      this.settle = { resolve, reject };
    });
    // Quem espera é `beforeNavigate`; sem ninguém esperando, a rejeição não pode ficar solta.
    this.ready.catch(() => undefined);
    this.update({ status: 'starting', progress: 0 });
    const handle = this.deps.launcher.launch(port, {
      onProgress: (progress) => {
        if (this.process !== handle) return;
        if (progress >= 100) {
          this.update({ status: 'ready', progress: 100 });
          this.settle?.resolve();
          this.settle = null;
        } else if (this.current.status === 'starting') {
          this.update({ status: 'starting', progress });
        }
      },
      onExit: () => {
        if (this.process !== handle) return;
        this.process = null;
        this.deps.logger.warn('Glove: o processo tor terminou.');
        this.settle?.reject(new Error('Tor falhou'));
        this.settle = null;
        // Caiu depois de pronto: as navegações seguintes também ficam sabendo.
        this.ready = Promise.reject(new Error('Tor falhou'));
        this.ready.catch(() => undefined);
        this.update({ status: 'failed', progress: 0 });
      },
    });
    this.process = handle;
  }

  private update(state: TorState): void {
    this.current = state;
    this.deps.onChange();
  }
}
