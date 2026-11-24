import { describe, expect, it } from 'vitest';
import type { HistoryEntry } from '../../../contracts/history';
import { daysAgo, groupByDay } from './history-days';

const at = (year: number, month: number, day: number, hour: number) =>
  new Date(year, month - 1, day, hour).getTime();

const entry = (id: number, visitedAt: number): HistoryEntry => ({
  id,
  url: `https://site.example/${String(id)}`,
  title: '',
  visitedAt,
});

describe('groupByDay', () => {
  it('junta as visitas do mesmo dia local, mantendo a ordem', () => {
    const days = groupByDay([
      entry(3, at(2026, 11, 21, 23)),
      entry(2, at(2026, 11, 21, 0)),
      entry(1, at(2026, 11, 20, 23)),
    ]);
    expect(days.map(({ key, entries }) => [key, entries.map(({ id }) => id)])).toEqual([
      ['2026-11-21', [3, 2]],
      ['2026-11-20', [1]],
    ]);
  });

  it('sem visitas, sem dias', () => {
    expect(groupByDay([])).toEqual([]);
  });
});

describe('daysAgo', () => {
  it('conta dias de calendário, não 24 horas', () => {
    const now = at(2026, 11, 21, 0);
    const [today, yesterday, older] = groupByDay([
      entry(3, at(2026, 11, 21, 0)),
      entry(2, at(2026, 11, 20, 23)),
      entry(1, at(2026, 11, 1, 12)),
    ]);
    expect(today && daysAgo(today.start, now)).toBe(0);
    expect(yesterday && daysAgo(yesterday.start, now)).toBe(1);
    expect(older && daysAgo(older.start, now)).toBe(20);
  });
});
