import { app, webContents } from 'electron';
import type { TabMemory, TaskList } from '../../contracts/tasks';
import {
  buildTaskList,
  tabMemoryOf,
  type ProcessMetric,
  type WindowTasks,
} from '../domain/resources/task-list';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type TaskHandlerDependencies = {
  /** As janelas abertas, pela id do WebContents da UI de cada uma. */
  runtimes: ReadonlyMap<number, BrowserRuntime>;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

function windowsOf(runtimes: TaskHandlerDependencies['runtimes']): WindowTasks[] {
  return [...runtimes.entries()].map(([windowId, { scope, tabs }]) => ({
    windowId,
    isPrivate: scope === 'private',
    tabs: tabs.taskTabs(),
  }));
}

function processMetrics(): ProcessMetric[] {
  return app.getAppMetrics().map(({ pid, memory, cpu }) => ({
    pid,
    memoryKb: memory.workingSetSize,
    cpuPercent: cpu.percentCPUUsage,
  }));
}

function pidOf(contentsId: number): number | null {
  const contents = webContents.fromId(contentsId);
  return contents && !contents.isDestroyed() ? contents.getOSProcessId() : null;
}

/** Números de cada aba e do navegador, de todas as janelas (FEAT-031). */
function taskList(runtimes: TaskHandlerDependencies['runtimes'], viewer: BrowserRuntime): TaskList {
  return buildTaskList(windowsOf(runtimes), processMetrics(), pidOf, viewer.scope === 'private');
}

/** A memória de uma aba da janela que pergunta, para a dica dela (FEAT-118). */
function tabMemory(
  runtimes: TaskHandlerDependencies['runtimes'],
  viewer: BrowserRuntime,
  tabId: number,
): TabMemory | null {
  const windowId = [...runtimes.entries()].find(([, runtime]) => runtime === viewer)?.[0];
  if (windowId === undefined) return null;
  return tabMemoryOf({ windowId, tabId }, windowsOf(runtimes), processMetrics(), pidOf);
}

/** O gerenciador de tarefas (FEAT-031): listar, suspender e fechar abas de qualquer janela. */
export function taskHandlers({
  runtimes,
  runtimeOf,
}: TaskHandlerDependencies): Pick<
  IpcHandlers,
  'tasks:list' | 'tasks:suspend' | 'tasks:close' | 'tasks:tab-memory'
> {
  return {
    'tasks:list': (_input, sender) => taskList(runtimes, runtimeOf(sender)),
    'tasks:suspend': async ({ windowId, tabId }) => {
      await runtimes.get(windowId)?.tabs.suspendTab(tabId);
    },
    'tasks:close': ({ windowId, tabId }) => {
      runtimes.get(windowId)?.tabs.close(tabId);
    },
    'tasks:tab-memory': (tabId, sender) => tabMemory(runtimes, runtimeOf(sender), tabId),
  };
}
