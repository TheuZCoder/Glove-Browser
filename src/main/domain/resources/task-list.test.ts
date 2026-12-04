import { describe, expect, it } from 'vitest';
import { buildTaskList, tabMemoryOf, type WindowTasks } from './task-list';

const WINDOWS: WindowTasks[] = [
  {
    windowId: 10,
    isPrivate: false,
    tabs: [
      { id: 1, title: 'A', url: 'https://a.test/', isActive: true, state: 'running', contentsId: 101 },
      { id: 2, title: 'A2', url: 'https://a.test/2', isActive: false, state: 'running', contentsId: 102 },
      { id: 3, title: 'B', url: 'https://b.test/', isActive: false, state: 'suspended', contentsId: null },
    ],
  },
  {
    windowId: 20,
    isPrivate: true,
    tabs: [
      { id: 1, title: 'Segredo', url: 'https://c.test/', isActive: true, state: 'running', contentsId: 201 },
    ],
  },
];
const METRICS = [
  { pid: 1, memoryKb: 90_000, cpuPercent: 1 }, // principal
  { pid: 2, memoryKb: 40_000, cpuPercent: 0.5 }, // GPU
  { pid: 11, memoryKb: 60_000, cpuPercent: 3 }, // a.test, duas abas
  { pid: 21, memoryKb: 30_000, cpuPercent: 0 }, // c.test
];
const PIDS: Record<number, number> = { 101: 11, 102: 11, 201: 21 };
const pidOf = (contentsId: number) => PIDS[contentsId] ?? null;

describe('buildTaskList', () => {
  it('liga cada aba ao seu processo e marca o processo dividido', () => {
    const { tabs } = buildTaskList(WINDOWS, METRICS, pidOf, false);
    expect(tabs[0]).toMatchObject({ windowId: 10, tabId: 1, memoryKb: 60_000, cpuPercent: 3, sharedProcess: true });
    expect(tabs[2]).toMatchObject({ state: 'suspended', memoryKb: null, cpuPercent: null, sharedProcess: false });
  });

  it('conta cada processo uma vez no total; o que não é de aba é do navegador', () => {
    const { browser, total } = buildTaskList(WINDOWS, METRICS, pidOf, false);
    expect(browser).toEqual({ memoryKb: 130_000, cpuPercent: 1.5 });
    expect(total).toEqual({ memoryKb: 220_000, cpuPercent: 4.5 });
  });

  it('de uma janela normal, a aba privada aparece sem título nem endereço', () => {
    const fromNormal = buildTaskList(WINDOWS, METRICS, pidOf, false).tabs[3];
    expect(fromNormal).toMatchObject({ isPrivate: true, title: '', url: '', memoryKb: 30_000 });
    const fromPrivate = buildTaskList(WINDOWS, METRICS, pidOf, true).tabs[3];
    expect(fromPrivate).toMatchObject({ title: 'Segredo', url: 'https://c.test/' });
  });

  it('processo que já saiu da lista de métricas fica sem números', () => {
    const { tabs } = buildTaskList(WINDOWS, [], pidOf, false);
    expect(tabs[0]).toMatchObject({ memoryKb: null, cpuPercent: null });
  });
});

describe('tabMemoryOf (FEAT-118)', () => {
  it('a aba que divide o processo mostra o número do grupo e quantas abas são', () => {
    expect(tabMemoryOf({ windowId: 10, tabId: 2 }, WINDOWS, METRICS, pidOf)).toEqual({
      windowId: 10,
      memoryKb: 60_000,
      tabs: 2,
    });
  });

  it('aba sozinha no processo; a mesma id em outra janela não se confunde', () => {
    expect(tabMemoryOf({ windowId: 20, tabId: 1 }, WINDOWS, METRICS, pidOf)).toEqual({
      windowId: 20,
      memoryKb: 30_000,
      tabs: 1,
    });
  });

  it('suspensa não tem processo; aba que não existe não tem dica', () => {
    expect(tabMemoryOf({ windowId: 10, tabId: 3 }, WINDOWS, METRICS, pidOf)).toEqual({
      windowId: 10,
      memoryKb: null,
      tabs: 1,
    });
    expect(tabMemoryOf({ windowId: 10, tabId: 9 }, WINDOWS, METRICS, pidOf)).toBeNull();
  });
});
