/**
 * Agrupa várias mudanças de estado em um único envio para a UI (RNF-PERF-02).
 * Eventos de carregamento chegam em rajadas; enviar o estado inteiro a cada um gera re-render
 * desnecessário. Com o atraso de um quadro (~16 ms) a UI continua parecendo imediata.
 */
export class StatePublisher<State> {
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly snapshot: () => State,
    private readonly send: (state: State) => void,
    private readonly delayMs = 16,
  ) {}

  schedule(): void {
    if (this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.flush();
    }, this.delayMs);
  }

  /** Envia agora; usado quando a UI acabou de carregar e precisa do estado completo. */
  flush(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.send(this.snapshot());
  }

  dispose(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
