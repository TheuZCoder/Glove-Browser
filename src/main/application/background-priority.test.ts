import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PriorityProcess } from '../domain/resources/background-priority';
import { BackgroundPriority, type BackgroundPriorityDependencies } from './background-priority';

function setup(overrides: Partial<BackgroundPriorityDependencies> = {}) {
  const state = {
    enabled: true,
    processes: [
      { pid: 1, type: 'Browser' },
      { pid: 4, type: 'Tab' },
      { pid: 5, type: 'Tab' },
    ] as PriorityProcess[],
    keep: new Set<number>(),
  };
  const setLowered = vi.fn<(pid: number, lowered: boolean) => void>();
  const priority = new BackgroundPriority({
    supported: true,
    enabled: () => state.enabled,
    processes: () => state.processes,
    keepNormal: () => state.keep,
    setLowered,
    settleMs: 1000,
    ...overrides,
  });
  return { priority, state, setLowered };
}

describe('BackgroundPriority', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('CA-01: ao sair do Glove, baixa as páginas; ao voltar, devolve', () => {
    const { priority, setLowered } = setup();
    priority.appAway(true);
    expect(setLowered.mock.calls).toEqual([
      [4, true],
      [5, true],
    ]);
    setLowered.mockClear();
    priority.appAway(false);
    expect(setLowered.mock.calls).toEqual([
      [4, false],
      [5, false],
    ]);
    expect(priority.loweredProcesses()).toEqual([]);
  });

  it('CA-02: a página com som ou em chamada fica normal', () => {
    const { priority, state } = setup();
    state.keep = new Set([5]);
    priority.appAway(true);
    expect(priority.loweredProcesses()).toEqual([4]);
  });

  it('CA-03: uma aba que começa a tocar com o Glove fora volta ao normal, um segundo depois', () => {
    const { priority, state, setLowered } = setup();
    priority.appAway(true);
    setLowered.mockClear();
    state.keep = new Set([4]);
    priority.reschedule();
    priority.reschedule();
    expect(setLowered).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(setLowered.mock.calls).toEqual([[4, false]]);
    expect(priority.loweredProcesses()).toEqual([5]);
  });

  it('CA-04: no perfil Desempenho, nada muda; trocar para ele com o Glove fora devolve', () => {
    const { priority, state, setLowered } = setup();
    state.enabled = false;
    priority.appAway(true);
    expect(setLowered).not.toHaveBeenCalled();

    state.enabled = true;
    priority.reschedule();
    vi.advanceTimersByTime(1000);
    expect(priority.loweredProcesses()).toEqual([4, 5]);
    state.enabled = false;
    priority.reschedule();
    vi.advanceTimersByTime(1000);
    expect(priority.loweredProcesses()).toEqual([]);
  });

  it('CA-05: onde o sistema não deixa devolver a prioridade, nada muda', () => {
    const { priority, setLowered } = setup({ supported: false });
    priority.appAway(true);
    expect(setLowered).not.toHaveBeenCalled();
  });

  it('com o Glove na frente, mudanças de abas não fazem nada', () => {
    const { priority, setLowered } = setup();
    priority.reschedule();
    vi.advanceTimersByTime(5000);
    expect(setLowered).not.toHaveBeenCalled();
  });

  it('voltar antes do segundo cancela a conta pendente', () => {
    const { priority, setLowered } = setup();
    priority.appAway(true);
    priority.reschedule();
    priority.appAway(false);
    setLowered.mockClear();
    vi.advanceTimersByTime(1000);
    expect(setLowered).not.toHaveBeenCalled();
  });
});
