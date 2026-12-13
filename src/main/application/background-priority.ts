import { processesToLower, type PriorityProcess } from '../domain/resources/background-priority';

export type BackgroundPriorityDependencies = {
  /** O sistema deixa voltar a prioridade ao normal sem privilégio (só o Windows). */
  supported: boolean;
  /** O perfil atual cede a CPU (fora do Desempenho). */
  enabled: () => boolean;
  processes: () => readonly PriorityProcess[];
  /** Processos com aba tocando som ou em chamada. */
  keepNormal: () => ReadonlySet<number>;
  /** Baixa (`true`) ou volta ao normal; um processo que já fechou é ignorado. */
  setLowered: (pid: number, lowered: boolean) => void;
  /** Espera para juntar as mudanças de abas enquanto o Glove está fora da frente. */
  settleMs?: number;
};

/** Juntar as mudanças das abas: tocar e parar de tocar vêm em rajada. */
const SETTLE_MS = 1000;

/**
 * Prioridade baixa com o Glove fora da frente (FEAT-150, RF-RES-24). Nada roda com o Glove na
 * frente: ao sair, baixa as páginas uma vez; ao voltar, devolve. Enquanto está fora, uma aba
 * que começa ou para de tocar som refaz a conta, um segundo depois.
 */
export class BackgroundPriority {
  private away = false;
  private readonly lowered = new Set<number>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: BackgroundPriorityDependencies) {}

  /** O usuário foi para outro programa (`true`) ou voltou para o Glove. */
  appAway(away: boolean): void {
    this.away = away;
    this.cancelTimer();
    this.apply();
  }

  /** As abas ou o perfil mudaram: só faz algo com o Glove fora da frente. */
  reschedule(): void {
    if (!this.away && this.lowered.size === 0) return;
    if (this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.apply();
    }, this.deps.settleMs ?? SETTLE_MS);
    this.timer.unref();
  }

  /** Processos com prioridade baixa agora, para os testes. */
  loweredProcesses(): number[] {
    return [...this.lowered];
  }

  private apply(): void {
    const active = this.away && this.deps.supported && this.deps.enabled();
    const target = new Set(
      active ? processesToLower(this.deps.processes(), this.deps.keepNormal()) : [],
    );
    for (const pid of this.lowered) {
      if (target.has(pid)) continue;
      this.deps.setLowered(pid, false);
      this.lowered.delete(pid);
    }
    for (const pid of target) {
      if (this.lowered.has(pid)) continue;
      this.deps.setLowered(pid, true);
      this.lowered.add(pid);
    }
  }

  private cancelTimer(): void {
    if (this.timer === null) return;
    clearTimeout(this.timer);
    this.timer = null;
  }
}
