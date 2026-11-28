import {
  isUnderMemoryPressure,
  PRESSURE_MIN_BACKGROUND_MS,
  type SystemMemory,
} from '../domain/resources/memory-pressure';
import type { OneShotTimer } from './suspension-scheduler';

/** Entre duas conferências da memória, com folga. Ler a memória do sistema é barato. */
export const PRESSURE_CHECK_MS = 30_000;
/** Ainda sob pressão depois de suspender uma aba: confere logo, para soltar a próxima. */
export const PRESSURE_RECHECK_MS = 5_000;

/** O que o monitor precisa de cada janela. */
export type PressureWindow = {
  pressureCandidate(): { id: number; inactiveSince: number } | null;
  suspendTab(id: number): Promise<boolean>;
};

export type MemoryPressureMonitorOptions = {
  windows: () => Iterable<PressureWindow>;
  memory: () => SystemMemory;
  now: () => number;
  timer: OneShotTimer;
  onError: (error: unknown) => void;
  /** Só nos testes E2E: prazos curtos no lugar dos de verdade. */
  timing?: PressureTiming;
};

export type PressureTiming = { checkMs: number; recheckMs: number; minBackgroundMs: number };

const DEFAULT_TIMING: PressureTiming = {
  checkMs: PRESSURE_CHECK_MS,
  recheckMs: PRESSURE_RECHECK_MS,
  minBackgroundMs: PRESSURE_MIN_BACKGROUND_MS,
};

/**
 * Sob pressão de memória, suspende uma aba de fundo por vez, a mais antiga entre todas as
 * janelas (FEAT-045). A conferência só fica armada enquanto existe alguma aba de fundo que possa
 * sair: com uma aba só, ou só novas guias, nada roda.
 */
export class MemoryPressureMonitor {
  private armed = false;
  private running = false;
  private readonly timing: PressureTiming;

  constructor(private readonly options: MemoryPressureMonitorOptions) {
    this.timing = options.timing ?? DEFAULT_TIMING;
  }

  /** As abas mudaram. Barato: não lê a memória, só confere se há o que vigiar. */
  reschedule(): void {
    if (this.running) return;
    const watching = this.candidates().length > 0;
    if (watching && !this.armed) this.arm(this.timing.checkMs);
    else if (!watching && this.armed) this.disarm();
  }

  private candidates() {
    const found: { window: PressureWindow; id: number; inactiveSince: number }[] = [];
    for (const window of this.options.windows()) {
      const candidate = window.pressureCandidate();
      if (candidate) found.push({ window, ...candidate });
    }
    return found;
  }

  private arm(delayMs: number): void {
    this.armed = true;
    this.options.timer.start(() => {
      void this.check();
    }, delayMs);
  }

  private disarm(): void {
    this.armed = false;
    this.options.timer.stop();
  }

  private async check(): Promise<void> {
    this.armed = false;
    this.running = true;
    let pressured = false;
    try {
      pressured = isUnderMemoryPressure(this.options.memory());
      if (pressured) await this.suspendOldest();
    } catch (error) {
      this.options.onError(error);
    } finally {
      this.running = false;
      if (this.candidates().length > 0) {
        this.arm(pressured ? this.timing.recheckMs : this.timing.checkMs);
      }
    }
  }

  private async suspendOldest(): Promise<void> {
    const now = this.options.now();
    const ready = this.candidates().filter(
      ({ inactiveSince }) => now - inactiveSince >= this.timing.minBackgroundMs,
    );
    const oldest = ready.reduce<(typeof ready)[number] | null>(
      (best, item) => (best === null || item.inactiveSince < best.inactiveSince ? item : best),
      null,
    );
    if (oldest) await oldest.window.suspendTab(oldest.id);
  }
}
