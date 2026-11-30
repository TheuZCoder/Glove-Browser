import {
  CPU_SAMPLE_INTERVAL_MS,
  judgeCpuUse,
  type CpuSample,
  type CpuStrikes,
} from '../domain/resources/cpu-budget';
import type { Logger } from './ports';

export type CpuBudgetDependencies = {
  /** Uso de CPU de cada aba com página aberta, de todas as janelas. */
  sample: () => CpuSample[];
  /** Limite do perfil atual, em % de um núcleo; `null` desliga o orçamento. */
  budgetPercent: () => number | null;
  /** Sites que o usuário liberou. */
  isExemptSite: (site: string) => boolean;
  /** Freia (`true`) ou solta a página. */
  setThrottled: (contentsId: number, throttled: boolean) => Promise<void>;
  /** Alguma aba de alguma janela tem página aberta e acordada (não congelada). */
  hasPages: () => boolean;
  onChange: () => void;
  logger: Logger;
  /** Intervalo entre medições; os testes E2E encurtam. */
  intervalMs?: number;
};

/**
 * Orçamento de CPU por site (FEAT-053, RF-RES-09). Mede as abas a cada 10 s, só enquanto
 * existe página acordada e o perfil tem limite; freia a que abusar por 30 s e conta à UI. Com
 * todas as páginas congeladas (janela escondida, FEAT-126), o temporizador para.
 */
export class CpuBudgetMonitor {
  private timer: ReturnType<typeof setInterval> | null = null;
  private strikes: CpuStrikes = new Map();
  /** Páginas freadas agora, com o site delas. */
  private readonly limited = new Map<number, string>();

  constructor(private readonly deps: CpuBudgetDependencies) {}

  /** Liga ou desliga a medição conforme as abas e o perfil. Chamado a cada mudança. */
  reschedule(): void {
    const needed = this.deps.budgetPercent() !== null && this.deps.hasPages();
    if (needed && this.timer === null) {
      this.timer = setInterval(() => {
        void this.check();
      }, this.deps.intervalMs ?? CPU_SAMPLE_INTERVAL_MS);
      this.timer.unref();
    } else if (!needed && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
      this.strikes = new Map();
      void this.releaseAll();
    }
  }

  isLimited(contentsId: number): boolean {
    return this.limited.has(contentsId);
  }

  /** O usuário liberou o site: solta todas as páginas dele, em qualquer janela. */
  async releaseSite(site: string): Promise<void> {
    const ids = [...this.limited].filter(([, limitedSite]) => limitedSite === site);
    await Promise.all(ids.map(([contentsId]) => this.release(contentsId)));
    this.deps.onChange();
  }

  /** Uma medição; público para os testes e para não esperar o temporizador. */
  async check(): Promise<void> {
    try {
      const samples = this.deps.sample();
      await this.releaseGone(samples);
      const { strikes, throttle } = judgeCpuUse(
        samples.filter(({ contentsId }) => !this.limited.has(contentsId)),
        this.strikes,
        this.deps.budgetPercent(),
        (_contentsId, site) => this.deps.isExemptSite(site),
      );
      this.strikes = strikes;
      if (throttle.length === 0) return;
      for (const contentsId of throttle) {
        const site = samples.find((sample) => sample.contentsId === contentsId)?.site;
        if (site) this.limited.set(contentsId, site);
        await this.deps.setThrottled(contentsId, true);
      }
      this.deps.onChange();
    } catch (error) {
      this.deps.logger.error('Glove: falha ao medir o uso de CPU das abas.', error);
    }
  }

  /** Página fechada ou que foi para outro site: o freio não vale mais para ela. */
  private async releaseGone(samples: readonly CpuSample[]): Promise<void> {
    const current = new Map(samples.map(({ contentsId, site }) => [contentsId, site]));
    const gone = [...this.limited].filter(([contentsId, site]) => current.get(contentsId) !== site);
    if (gone.length === 0) return;
    await Promise.all(gone.map(([contentsId]) => this.release(contentsId)));
    this.deps.onChange();
  }

  private async releaseAll(): Promise<void> {
    if (this.limited.size === 0) return;
    await Promise.all([...this.limited.keys()].map((contentsId) => this.release(contentsId)));
    this.deps.onChange();
  }

  private async release(contentsId: number): Promise<void> {
    this.limited.delete(contentsId);
    await this.deps.setThrottled(contentsId, false);
  }
}
