import type {
  ResourceUse,
  TabMemory,
  TaskList,
  TaskRow,
  TaskState,
  TaskTarget,
} from '../../../contracts/tasks';

/** Aba como o TabManager a descreve, sem números de processo. */
export type TaskTab = {
  id: number;
  title: string;
  url: string;
  isActive: boolean;
  state: TaskState;
  /** Conteúdo web da página; `null` sem processo. */
  contentsId: number | null;
};

export type WindowTasks = { windowId: number; isPrivate: boolean; tabs: readonly TaskTab[] };

/** Um processo do Glove, como o `app.getAppMetrics()` do Electron informa. */
export type ProcessMetric = { pid: number; memoryKb: number; cpuPercent: number };

const sum = (metrics: readonly ProcessMetric[]): ResourceUse => ({
  memoryKb: metrics.reduce((total, { memoryKb }) => total + memoryKb, 0),
  cpuPercent: metrics.reduce((total, { cpuPercent }) => total + cpuPercent, 0),
});

/**
 * Junta as abas de todas as janelas com os números de cada processo (FEAT-031). Uma aba privada
 * vista de uma janela normal aparece sem título nem endereço: o gerenciador não pode vazar o que
 * a janela privada mostra.
 */
export function buildTaskList(
  windows: readonly WindowTasks[],
  metrics: readonly ProcessMetric[],
  pidOf: (contentsId: number) => number | null,
  viewerIsPrivate: boolean,
): TaskList {
  const byPid = new Map(metrics.map((metric) => [metric.pid, metric]));
  const entries = windows.flatMap((window) =>
    window.tabs.map((tab) => ({
      window,
      tab,
      pid: tab.contentsId === null ? null : pidOf(tab.contentsId),
    })),
  );
  const tabsPerPid = new Map<number, number>();
  for (const { pid } of entries) {
    if (pid !== null) tabsPerPid.set(pid, (tabsPerPid.get(pid) ?? 0) + 1);
  }

  const tabs = entries.map(({ window, tab, pid }): TaskRow => {
    const metric = pid === null ? undefined : byPid.get(pid);
    const hidden = window.isPrivate && !viewerIsPrivate;
    return {
      windowId: window.windowId,
      tabId: tab.id,
      title: hidden ? '' : tab.title,
      url: hidden ? '' : tab.url,
      isPrivate: window.isPrivate,
      isActive: tab.isActive,
      state: tab.state,
      memoryKb: metric?.memoryKb ?? null,
      cpuPercent: metric?.cpuPercent ?? null,
      sharedProcess: pid !== null && (tabsPerPid.get(pid) ?? 0) > 1,
    };
  });

  return {
    tabs,
    browser: sum(metrics.filter(({ pid }) => !tabsPerPid.has(pid))),
    total: sum(metrics),
  };
}

/**
 * A memória da aba `tabId` da janela `windowId`, para a dica da aba (FEAT-118). Abas do mesmo
 * site dividem um processo: o número é do grupo, e `tabs` diz quantas são, em vez de inventar um
 * número por aba.
 */
export function tabMemoryOf(
  target: TaskTarget,
  windows: readonly WindowTasks[],
  metrics: readonly ProcessMetric[],
  pidOf: (contentsId: number) => number | null,
): TabMemory | null {
  const tab = windows
    .find(({ windowId }) => windowId === target.windowId)
    ?.tabs.find(({ id }) => id === target.tabId);
  if (!tab) return null;
  const pid = tab.contentsId === null ? null : pidOf(tab.contentsId);
  const metric = pid === null ? undefined : metrics.find((candidate) => candidate.pid === pid);
  if (!metric) return { windowId: target.windowId, memoryKb: null, tabs: 1 };
  const tabs = windows
    .flatMap((window) => window.tabs)
    .filter(({ contentsId }) => contentsId !== null && pidOf(contentsId) === pid).length;
  return { windowId: target.windowId, memoryKb: metric.memoryKb, tabs };
}
