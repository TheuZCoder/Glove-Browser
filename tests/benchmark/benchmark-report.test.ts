import { describe, expect, it } from 'vitest';
import {
  findRegressions,
  measure,
  measureIdle,
  median,
  toMarkdown,
  type BenchmarkReport,
  type ScenarioResult,
} from './benchmark-report';

const report = (scenarios: ScenarioResult[]): BenchmarkReport => ({
  version: 1,
  date: '2026-11-24',
  platform: 'linux',
  arch: 'x64',
  cpus: 4,
  electron: '45.0.0',
  memorySource: 'pss',
  scenarios,
});

const sample = (pid: number, type: string, memoryKb: number, cpuSeconds = 0, wakeups = 0) => ({
  pid,
  type,
  memoryKb,
  cpuSeconds,
  idleWakeupsPerSecond: wakeups,
});

describe('measure', () => {
  it('soma a memória de todos os processos e separa por tipo', () => {
    expect(
      measure([sample(1, 'Browser', 102_400), sample(2, 'Tab', 51_200), sample(3, 'Tab', 25_600)]),
    ).toEqual({ memoryMb: 175, processes: 3, byType: { Browser: 100, Tab: 75 } });
  });
});

describe('measureIdle', () => {
  it('converte os segundos de CPU gastos na janela em % de um núcleo', () => {
    const before = [sample(1, 'Browser', 0, 10), sample(2, 'Tab', 0, 4)];
    const after = [sample(1, 'Browser', 0, 10.05, 3), sample(2, 'Tab', 0, 4.05, 2)];
    expect(measureIdle(before, after, 10_000)).toEqual({
      cpuPercent: 1,
      wakeupsPerSecond: 5,
      processes: 2,
    });
  });

  it('ignora processos que nasceram ou morreram durante a janela', () => {
    const before = [sample(1, 'Browser', 0, 10), sample(2, 'Tab', 0, 4)];
    const after = [sample(1, 'Browser', 0, 10.1), sample(3, 'Tab', 0, 50)];
    expect(measureIdle(before, after, 10_000)).toEqual({
      cpuPercent: 1,
      wakeupsPerSecond: 0,
      processes: 1,
    });
  });
});

describe('median', () => {
  it('pega o valor do meio, ignorando a ordem', () => {
    expect(median([900, 300, 400])).toBe(400);
  });

  it('com quantidade par, faz a média dos dois do meio', () => {
    expect(median([1, 4, 2, 3])).toBe(2.5);
  });

  it('recusa lista vazia', () => {
    expect(() => median([])).toThrow();
  });
});

describe('findRegressions (CA-04)', () => {
  const baseline = report([
    { id: 'one-tab', value: 200, unit: 'MB', processes: 5 },
    { id: 'startup', value: 1000, unit: 'ms', processes: null },
    { id: 'idle-cpu', value: 0.2, unit: '%', processes: 30 },
  ]);

  it('aponta o cenário que piorou mais de 10%', () => {
    const current = report([
      { id: 'one-tab', value: 230, unit: 'MB', processes: 5 },
      { id: 'startup', value: 1050, unit: 'ms', processes: null },
    ]);
    expect(findRegressions(baseline, current)).toEqual([
      { id: 'one-tab', baseline: 200, current: 230, change: 0.15 },
    ]);
  });

  it('não acusa melhora nem variação dentro do ruído', () => {
    const current = report([
      { id: 'one-tab', value: 150, unit: 'MB', processes: 5 },
      { id: 'idle-cpu', value: 0.6, unit: '%', processes: 30 },
    ]);
    expect(findRegressions(baseline, current)).toEqual([]);
  });

  it('ignora cenário que não existe na linha de base', () => {
    const current = report([{ id: 'thirty-tabs', value: 900, unit: 'MB', processes: 33 }]);
    expect(findRegressions(baseline, current)).toEqual([]);
  });
});

describe('toMarkdown', () => {
  it('monta uma linha por cenário', () => {
    const table = toMarkdown(
      report([
        { id: 'startup', value: 812, unit: 'ms', processes: null },
        { id: 'idle-cpu', value: 0.3, unit: '%', processes: 14 },
      ]),
    );
    expect(table).toContain('| Partida até a barra de endereço utilizável | 812 ms | — |');
    expect(table).toContain('| CPU ociosa com 10 abas (média de 10 s) | 0.3% | 14 |');
  });

  it('cita as opções do Chromium a mais, se houver', () => {
    const table = toMarkdown({ ...report([]), extraArgs: ['--js-flags=--optimize-for-size'] });
    expect(table).toContain('Opções a mais: `--js-flags=--optimize-for-size`.');
  });

  it('lista a memória por tipo de processo, maior primeiro', () => {
    const table = toMarkdown(
      report([
        { id: 'one-tab', value: 150, unit: 'MB', processes: 3, byType: { Tab: 50, Browser: 100 } },
      ]),
    );
    expect(table).toContain('| Memória com 1 aba (nova guia) | Browser 100 · Tab 50 |');
  });
});
