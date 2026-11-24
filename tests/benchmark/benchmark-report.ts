/**
 * Regras puras do benchmark de recursos (FEAT-037, RNF-PERF-01): somar as métricas dos
 * processos, resumir repetições, comparar com uma linha de base e montar a tabela do relatório.
 * O cenário que mede fica em `resources.spec.ts`; aqui não há Electron nem disco.
 */

/** Um processo do Glove numa leitura, só com o que interessa ao benchmark. */
export type ProcessSample = {
  pid: number;
  /** Tipo do Chromium: `Browser`, `Tab`, `GPU`, `Utility`... */
  type: string;
  /**
   * Memória do processo em KB. No Linux é a PSS (páginas compartilhadas divididas entre os
   * processos), no Windows a memória privada: somar o conjunto de trabalho contaria as
   * bibliotecas compartilhadas uma vez por processo.
   */
  memoryKb: number;
  /** Segundos de CPU desde que o processo nasceu (`cpu.cumulativeCPUUsage`). */
  cpuSeconds: number;
  /** Despertares por segundo desde a leitura anterior (`cpu.idleWakeupsPerSecond`). */
  idleWakeupsPerSecond: number;
};

export type Measurement = {
  memoryMb: number;
  processes: number;
  /** Memória por tipo de processo, em MB, para saber onde ela está. */
  byType: Record<string, number>;
};

export type ScenarioId =
  | 'startup'
  | 'one-tab'
  | 'ten-tabs'
  | 'ten-tabs-suspended'
  | 'thirty-tabs'
  | 'idle-cpu'
  | 'idle-wakeups'
  | 'js-workload';

export type ScenarioUnit = 'MB' | 'ms' | '%' | '/s';

export type ScenarioResult = {
  id: ScenarioId;
  /** Valor principal do cenário, na unidade `unit`. Para todos, menor é melhor. */
  value: number;
  unit: ScenarioUnit;
  processes: number | null;
  byType?: Record<string, number>;
};

export type BenchmarkReport = {
  version: 1;
  date: string;
  platform: string;
  arch: string;
  cpus: number;
  electron: string;
  /** De onde veio a memória: `pss` (Linux), `private` (Windows) ou `working-set`. */
  memorySource: string;
  /** Opções do Chromium a mais desta execução (`GLOVE_BENCHMARK_ARGS`), se houver. */
  extraArgs?: string[];
  scenarios: ScenarioResult[];
};

const KB_PER_MB = 1024;

export function measure(samples: readonly ProcessSample[]): Measurement {
  const byTypeKb = new Map<string, number>();
  for (const { type, memoryKb } of samples) {
    byTypeKb.set(type, (byTypeKb.get(type) ?? 0) + memoryKb);
  }
  const memoryKb = samples.reduce((total, sample) => total + sample.memoryKb, 0);
  return {
    memoryMb: round(memoryKb / KB_PER_MB),
    processes: samples.length,
    byType: Object.fromEntries([...byTypeKb].map(([type, kb]) => [type, round(kb / KB_PER_MB)])),
  };
}

export type IdleMeasurement = { cpuPercent: number; wakeupsPerSecond: number; processes: number };

/**
 * CPU entre duas leituras, em % de um núcleo, somando os processos que existem nas duas
 * (um processo que nasceu ou morreu no meio não tem como entrar na conta).
 */
export function measureIdle(
  before: readonly ProcessSample[],
  after: readonly ProcessSample[],
  windowMs: number,
): IdleMeasurement {
  const startOf = new Map(before.map(({ pid, cpuSeconds }) => [pid, cpuSeconds]));
  const kept = after.filter(({ pid }) => startOf.has(pid));
  const cpuSeconds = kept.reduce(
    (total, { pid, cpuSeconds: end }) => total + Math.max(end - (startOf.get(pid) ?? end), 0),
    0,
  );
  const wakeups = kept.reduce((total, sample) => total + sample.idleWakeupsPerSecond, 0);
  return {
    cpuPercent: round((cpuSeconds / (windowMs / 1000)) * 100, 100),
    wakeupsPerSecond: round(wakeups),
    processes: kept.length,
  };
}

/** Mediana: uma repetição lenta (disco frio, GC) não puxa o resultado como a média puxaria. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error('Mediana de lista vazia.');
  const sorted = [...values].sort((a, b) => a - b);
  const upper = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const lower = sorted[Math.ceil(sorted.length / 2) - 1] ?? 0;
  return round((lower + upper) / 2);
}

/** Tolerância padrão antes de chamar uma diferença de regressão (RNF-PERF-01). */
export const REGRESSION_TOLERANCE = 0.1;

/**
 * Abaixo destes valores a variação entre execuções é maior que a diferença medida: CPU ociosa
 * oscila entre 0 e 1% e não vira regressão só por dobrar de 0,2% para 0,4%.
 */
const NOISE_FLOOR: Record<ScenarioUnit, number> = { MB: 5, ms: 50, '%': 1, '/s': 20 };

export type Regression = { id: ScenarioId; baseline: number; current: number; change: number };

/** Cenários que pioraram mais que a tolerância em relação à linha de base (menor é melhor). */
export function findRegressions(
  baseline: BenchmarkReport,
  current: BenchmarkReport,
  tolerance = REGRESSION_TOLERANCE,
): Regression[] {
  const before = new Map(baseline.scenarios.map((scenario) => [scenario.id, scenario]));
  return current.scenarios.flatMap((scenario) => {
    const previous = before.get(scenario.id);
    if (previous?.unit !== scenario.unit) return [];
    const difference = scenario.value - previous.value;
    if (difference <= NOISE_FLOOR[scenario.unit]) return [];
    const change = previous.value === 0 ? Infinity : difference / previous.value;
    if (change <= tolerance) return [];
    return [{ id: scenario.id, baseline: previous.value, current: scenario.value, change }];
  });
}

const SCENARIO_LABELS: Record<ScenarioId, string> = {
  startup: 'Partida até a barra de endereço utilizável',
  'one-tab': 'Memória com 1 aba (nova guia)',
  'ten-tabs': 'Memória com 10 abas carregadas',
  'ten-tabs-suspended': 'Memória com 10 abas, 9 suspensas',
  'thirty-tabs': 'Memória com 30 abas carregadas',
  'idle-cpu': 'CPU ociosa com 10 abas (média de 10 s)',
  'idle-wakeups': 'Despertares de CPU com 10 abas ociosas',
  'js-workload': 'Carga de JavaScript na página (mediana de 7)',
};

/** Tabela em Markdown para colar no relatório de `docs/benchmarks/`. */
export function toMarkdown(report: BenchmarkReport): string {
  const header = [
    `Glove em ${report.platform}/${report.arch}, ${report.cpus} núcleos, Electron ${report.electron}, ${report.date}. Memória: ${report.memorySource}.${extraArgsNote(report.extraArgs)}`,
    '',
    '| Cenário | Resultado | Processos |',
    '|---|---:|---:|',
  ];
  const rows = report.scenarios.map(
    ({ id, value, unit, processes }) =>
      `| ${SCENARIO_LABELS[id]} | ${formatValue(value, unit)} | ${processes ?? '—'} |`,
  );
  const breakdown = report.scenarios.flatMap(({ id, byType }) =>
    byType ? [`| ${SCENARIO_LABELS[id]} | ${formatBreakdown(byType)} |`] : [],
  );
  if (breakdown.length === 0) return [...header, ...rows].join('\n');
  return [
    ...header,
    ...rows,
    '',
    '| Cenário | Memória por tipo de processo (MB) |',
    '|---|---|',
    ...breakdown,
  ].join('\n');
}

/** Maior primeiro: é por onde vale começar a cortar. */
function formatBreakdown(byType: Record<string, number>): string {
  return Object.entries(byType)
    .sort(([, a], [, b]) => b - a)
    .map(([type, mb]) => `${type} ${mb}`)
    .join(' · ');
}

function extraArgsNote(extraArgs: readonly string[] | undefined): string {
  return extraArgs && extraArgs.length > 0 ? ` Opções a mais: \`${extraArgs.join(' ')}\`.` : '';
}

function formatValue(value: number, unit: ScenarioUnit): string {
  return unit === '%' ? `${value}%` : `${value} ${unit}`;
}

function round(value: number, precision = 10): number {
  return Math.round(value * precision) / precision;
}
