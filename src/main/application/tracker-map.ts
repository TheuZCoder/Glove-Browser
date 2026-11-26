import type { TrackerReport } from '../../contracts/trackers';
import { TRACKER_REPORT_WINDOW_MS, type Sighting } from '../domain/trackers/tracker-map';
import type { TrackerSightingsRepository } from './ports';

/** Gravar em lote: um bloqueio não vira uma escrita em disco. */
export const TRACKER_FLUSH_MS = 30_000;

export type TrackerMapDependencies = {
  /** Aberto na partida; `null` antes, depois de fechar ou se o arquivo não abriu. */
  repository: () => TrackerSightingsRepository | null;
  now: () => number;
  /** Agenda a gravação; devolve como cancelar. Os testes trocam pelo relógio falso. */
  schedule?: (run: () => void, delayMs: number) => () => void;
};

const scheduleWithTimer = (run: () => void, delayMs: number) => {
  const timer = setTimeout(run, delayMs);
  timer.unref();
  return () => {
    clearTimeout(timer);
  };
};

/**
 * "Quem te segue" (FEAT-056, RF-PRV-18). Junta na memória os pares domínio barrado × site e
 * grava em lote a cada 30 s, ou antes de responder ao relatório e ao sair.
 */
export class TrackerMap {
  private readonly pending = new Map<string, Sighting & { seenAt: number }>();
  private cancelFlush: (() => void) | null = null;

  constructor(private readonly deps: TrackerMapDependencies) {}

  sighted(sighting: Sighting): void {
    if (!this.deps.repository()) return;
    this.pending.set(`${sighting.tracker} ${sighting.site}`, {
      ...sighting,
      seenAt: this.deps.now(),
    });
    this.cancelFlush ??= (this.deps.schedule ?? scheduleWithTimer)(() => {
      this.flush();
    }, TRACKER_FLUSH_MS);
  }

  flush(): void {
    this.cancelFlush?.();
    this.cancelFlush = null;
    if (this.pending.size === 0) return;
    this.deps.repository()?.record([...this.pending.values()]);
    this.pending.clear();
  }

  report(): TrackerReport {
    this.flush();
    const since = this.deps.now() - TRACKER_REPORT_WINDOW_MS;
    return { since, trackers: this.deps.repository()?.report(since) ?? [] };
  }

  /** Limpar o histórico também limpa isto: os sites são sites que o usuário abriu. */
  removeMatching(filter: { since: number | null; site: string | null }): void {
    this.flush();
    this.deps.repository()?.removeMatching(filter);
  }
}
