/** Entre duas conferências seguidas, no mínimo isto: uma aba que não sai não vira laço. */
export const MIN_GAP_MS = 1_000;

/** Depois de uma falha ao suspender, só tenta de novo depois disto. */
export const AFTER_ERROR_MS = 60_000;

/** Um temporizador que dispara uma vez; na produção, `setTimeout` com `unref`. */
export type OneShotTimer = {
  start(callback: () => void, delayMs: number): void;
  stop(): void;
};

/** O que o agendador precisa de cada janela. */
export type SuspendableWindow = {
  suspendInactive(suspendAfterMs: number | null): Promise<void>;
  nextSuspensionAt(suspendAfterMs: number | null): number | null;
};

export type SuspensionSchedulerOptions = {
  windows: () => Iterable<SuspendableWindow>;
  /** Tempo em segundo plano até a suspensão, pelo perfil atual; `null`: nunca. */
  suspendAfterMs: () => number | null;
  now: () => number;
  timer: OneShotTimer;
  onError: (error: unknown) => void;
};

/**
 * Suspende abas inativas sem varrer as janelas a cada minuto (FEAT-041). Um só temporizador fica
 * armado para o prazo mais próximo entre todas as abas; sem prazo, nenhum. Quem muda as abas ou o
 * perfil chama `reschedule`, que junta várias chamadas seguidas numa conta só.
 */
export class SuspensionScheduler {
  /** O prazo para o qual o temporizador está armado; `null` com ele parado. */
  private armedFor: number | null = null;
  private pending = false;
  private running = false;
  /** Antes disto, não confere de novo (depois de uma conferência ou de uma falha). */
  private notBefore = 0;

  constructor(private readonly options: SuspensionSchedulerOptions) {}

  /** Refaz a conta do próximo prazo depois da mudança atual. Barato de chamar muitas vezes. */
  reschedule(): void {
    if (this.pending) return;
    this.pending = true;
    queueMicrotask(() => {
      this.pending = false;
      this.arm();
    });
  }

  private arm(): void {
    if (this.running) return;
    const limit = this.options.suspendAfterMs();
    let next: number | null = null;
    for (const window of this.options.windows()) {
      const at = window.nextSuspensionAt(limit);
      if (at !== null && (next === null || at < next)) next = at;
    }
    if (next !== null) next = Math.max(next, this.notBefore);
    if (next === this.armedFor) return;
    this.options.timer.stop();
    this.armedFor = next;
    if (next === null) return;
    this.options.timer.start(
      () => {
        void this.fire();
      },
      Math.max(0, next - this.options.now()),
    );
  }

  private async fire(): Promise<void> {
    this.armedFor = null;
    this.running = true;
    const limit = this.options.suspendAfterMs();
    let failed = true;
    try {
      const results = await Promise.all(
        [...this.options.windows()].map((window) =>
          window.suspendInactive(limit).then(
            () => true,
            (error: unknown) => {
              this.options.onError(error);
              return false;
            },
          ),
        ),
      );
      failed = results.includes(false);
    } finally {
      this.running = false;
      this.notBefore = this.options.now() + (failed ? AFTER_ERROR_MS : MIN_GAP_MS);
      this.arm();
    }
  }
}

/** O temporizador de verdade; `unref` para não segurar o processo aberto. */
export function nodeOneShotTimer(): OneShotTimer {
  let handle: ReturnType<typeof setTimeout> | null = null;
  return {
    start(callback, delayMs) {
      if (handle !== null) clearTimeout(handle);
      handle = setTimeout(() => {
        handle = null;
        callback();
      }, delayMs);
      handle.unref();
    },
    stop() {
      if (handle !== null) clearTimeout(handle);
      handle = null;
    },
  };
}
