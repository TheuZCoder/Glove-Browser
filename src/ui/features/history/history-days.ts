import type { HistoryEntry } from '../../../contracts/history';

export type HistoryDay = {
  /** Data local, `AAAA-MM-DD`: estável para servir de chave. */
  key: string;
  /** Meia-noite local do dia, em ms. */
  start: number;
  entries: HistoryEntry[];
};

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function dayKey(start: number): string {
  const date = new Date(start);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear())}-${month}-${day}`;
}

/** Agrupa as visitas (já da mais recente para a mais antiga) pelo dia local em que aconteceram. */
export function groupByDay(entries: readonly HistoryEntry[]): HistoryDay[] {
  const days: HistoryDay[] = [];
  for (const entry of entries) {
    const start = startOfDay(entry.visitedAt);
    const last = days.at(-1);
    if (last?.start === start) last.entries.push(entry);
    else days.push({ key: dayKey(start), start, entries: [entry] });
  }
  return days;
}

/** Quantos dias de calendário separam `start` de hoje: 0 é hoje, 1 é ontem. */
export function daysAgo(start: number, now: number): number {
  // Arredonda por causa dos dias de 23 h ou 25 h na troca do horário de verão.
  return Math.round((startOfDay(now) - start) / (24 * 60 * 60 * 1000));
}
