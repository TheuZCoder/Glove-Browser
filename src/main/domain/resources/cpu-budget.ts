import type { ResourceProfile } from '../../../contracts/settings';

/**
 * Orçamento de CPU por site (FEAT-053, RF-RES-09). Regras puras: quem chama mede cada aba e
 * recebe as que passaram do limite por tempo demais.
 */

/** Intervalo entre medições, enquanto há aba com página e o perfil tem limite. */
export const CPU_SAMPLE_INTERVAL_MS = 10_000;

/** Medições seguidas acima do limite até frear: 30 s de abuso, não um pico de carregamento. */
export const CPU_STRIKES_TO_THROTTLE = 3;

/**
 * Uso de CPU tolerado por aba, em % de um núcleo, por perfil. `null`: sem orçamento. Uma página
 * comum fica bem abaixo disso depois de carregar; quem passa por 30 s é minerador, anúncio
 * pesado ou script em laço.
 */
export const CPU_BUDGET_PERCENT: Record<ResourceProfile, number | null> = {
  economy: 30,
  balanced: 60,
  performance: null,
};

/** Quanto a página fica mais lenta quando freada (`Emulation.setCPUThrottlingRate`). */
export const CPU_THROTTLE_RATE = 4;

export type CpuSample = {
  contentsId: number;
  /** Domínio registrável da página; `null` sem site. */
  site: string | null;
  cpuPercent: number;
  /** Tocando áudio: uma chamada ou música não deve ser freada. */
  isAudible: boolean;
  /**
   * Jogo na frente (FEAT-159): a aba da frente da janela com o foco, em tela cheia, com o mouse
   * preso ou num site do controle virtual. Um jogo passa do limite o tempo todo e não deve ser
   * freado no meio da partida.
   */
  isPlaying: boolean;
};

/** Medições acima do limite, por conteúdo web; quem já foi freado não conta mais. */
export type CpuStrikes = ReadonlyMap<number, number>;

export type CpuBudgetDecision = {
  strikes: CpuStrikes;
  /** Conteúdos a frear agora. */
  throttle: number[];
};

/**
 * Soma uma medição. Uma aba acima do limite ganha um ponto; abaixo, zera. Com
 * `CPU_STRIKES_TO_THROTTLE` pontos, entra em `throttle`. Nunca freia: site liberado pelo
 * usuário, aba tocando áudio, jogo na frente, aba sem site ou já freada. O jogo não acumula
 * pontos: ao sair da frente, a contagem começa do zero.
 */
export function judgeCpuUse(
  samples: readonly CpuSample[],
  previous: CpuStrikes,
  budgetPercent: number | null,
  isExempt: (contentsId: number, site: string) => boolean,
): CpuBudgetDecision {
  const strikes = new Map<number, number>();
  const throttle: number[] = [];
  if (budgetPercent === null) return { strikes, throttle };
  for (const { contentsId, site, cpuPercent, isAudible, isPlaying } of samples) {
    if (site === null || isAudible || isPlaying || isExempt(contentsId, site)) continue;
    if (cpuPercent <= budgetPercent) continue;
    const count = (previous.get(contentsId) ?? 0) + 1;
    if (count >= CPU_STRIKES_TO_THROTTLE) throttle.push(contentsId);
    else strikes.set(contentsId, count);
  }
  return { strikes, throttle };
}

/** A medição de uma aba com o processo da página dela. */
export type TabCpuReading = CpuSample & { pid: number };

/**
 * Abas do mesmo site dividem um processo (FEAT-064), e a CPU que o sistema mede é a do processo:
 * todas as abas dele recebem o mesmo número, e o freio do Chromium vale para o processo inteiro.
 * Por isso, se uma delas toca áudio ou é o jogo na frente (FEAT-159), nenhuma conta como
 * freável: frear a vizinha travaria a música, a chamada ou o jogo junto.
 */
export function shareProtectionByProcess(readings: readonly TabCpuReading[]): CpuSample[] {
  const pidsWhere = (flag: (reading: TabCpuReading) => boolean) =>
    new Set(readings.filter(flag).map(({ pid }) => pid));
  const audiblePids = pidsWhere(({ isAudible }) => isAudible);
  const playingPids = pidsWhere(({ isPlaying }) => isPlaying);
  return readings.map(({ contentsId, site, cpuPercent, pid }) => ({
    contentsId,
    site,
    cpuPercent,
    isAudible: audiblePids.has(pid),
    isPlaying: playingPids.has(pid),
  }));
}
