import { describe, expect, it } from 'vitest';
import { processesToLower, yieldsCpuWhenAway } from './background-priority';

describe('processesToLower', () => {
  it('baixa só as páginas, sem o principal, a GPU e o áudio', () => {
    const processes = [
      { pid: 1, type: 'Browser' },
      { pid: 2, type: 'GPU' },
      { pid: 3, type: 'Utility' },
      { pid: 4, type: 'Tab' },
      { pid: 5, type: 'Tab' },
    ];
    expect(processesToLower(processes, new Set())).toEqual([4, 5]);
  });

  it('a página com som ou em chamada fica normal', () => {
    const processes = [
      { pid: 4, type: 'Tab' },
      { pid: 5, type: 'Tab' },
    ];
    expect(processesToLower(processes, new Set([5]))).toEqual([4]);
  });
});

describe('yieldsCpuWhenAway', () => {
  it('vale no Economia e no Equilíbrio, não no Desempenho', () => {
    expect(yieldsCpuWhenAway('economy')).toBe(true);
    expect(yieldsCpuWhenAway('balanced')).toBe(true);
    expect(yieldsCpuWhenAway('performance')).toBe(false);
  });
});
