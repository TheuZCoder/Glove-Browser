/** Gerenciador de tarefas (FEAT-031, RF-RES-05). */
export type TaskState = 'running' | 'suspended' | 'new';

export type TaskRow = {
  /** Janela da aba; junto com `tabId` identifica a aba nas ações. */
  windowId: number;
  tabId: number;
  /** Vazio para uma aba privada vista de uma janela normal. */
  title: string;
  url: string;
  isPrivate: boolean;
  isActive: boolean;
  state: TaskState;
  /** Memória do processo da página, em KB; `null` sem processo (suspensa ou nova guia). */
  memoryKb: number | null;
  cpuPercent: number | null;
  /** O Chromium pôs outras abas do mesmo site no mesmo processo: os números são do grupo. */
  sharedProcess: boolean;
};

export type ResourceUse = { memoryKb: number; cpuPercent: number };

export type TaskList = {
  tabs: TaskRow[];
  /** Processos que não são de aba: principal, interface, GPU, rede. */
  browser: ResourceUse;
  total: ResourceUse;
};

export type TaskTarget = { windowId: number; tabId: number };

/**
 * A memória de uma aba, para a dica dela (FEAT-118). `memoryKb` é do processo da página, `null`
 * sem processo (suspensa ou nova guia); `tabs` são as abas que dividem esse processo (FEAT-064).
 * `windowId` serve para pedir "Suspender" pelo gerenciador de tarefas.
 */
export type TabMemory = { windowId: number; memoryKb: number | null; tabs: number };
