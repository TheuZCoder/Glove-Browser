/**
 * Com que pressa uma mudança precisa chegar à UI.
 * - `interaction`: resposta a algo que o usuário fez ou viu (abas, carregamento): ~1 quadro.
 * - `background`: contadores que mudam em rajada (bloqueios, bytes de download): no máximo 1 envio
 *   por segundo. Cada envio redesenha a interface; com 4 por segundo, uma página que pede rastreadores
 *   sem parar custava à interface 2,5 vezes mais CPU (FEAT-131).
 */
export type PublishUrgency = 'interaction' | 'background';

export type PublishDelays = Record<PublishUrgency, number>;

const DEFAULT_DELAYS: PublishDelays = { interaction: 16, background: 1000 };

/**
 * Agrupa várias mudanças de estado em um único envio para a UI (RNF-PERF-02, FEAT-001 CA-07).
 * Um envio agendado nunca é adiado por uma mudança nova; uma mudança mais urgente o antecipa.
 */
export class StatePublisher<State> {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dueAt = Number.POSITIVE_INFINITY;

  constructor(
    private readonly snapshot: () => State,
    private readonly send: (state: State) => void,
    private readonly delays: PublishDelays = DEFAULT_DELAYS,
    private readonly now: () => number = Date.now,
  ) {}

  schedule(urgency: PublishUrgency = 'interaction'): void {
    const dueAt = this.now() + this.delays[urgency];
    if (this.timer !== null && dueAt >= this.dueAt) return;
    this.cancel();
    this.dueAt = dueAt;
    this.timer = setTimeout(() => {
      this.flush();
    }, this.delays[urgency]);
  }

  /** Envia agora; usado quando a UI acabou de carregar e precisa do estado completo. */
  flush(): void {
    this.cancel();
    this.send(this.snapshot());
  }

  dispose(): void {
    this.cancel();
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.dueAt = Number.POSITIVE_INFINITY;
  }
}
