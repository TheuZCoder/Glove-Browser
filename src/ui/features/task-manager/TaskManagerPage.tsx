import { useEffect, useState } from 'react';
import type { GloveError, Result } from '../../../contracts/result';
import type { TaskList, TaskRow, TaskTarget } from '../../../contracts/tasks';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import { COMMUNICATION_ERROR, useGloveCall } from '../../shared/use-command';
import { formatCpu, formatMemory } from './task-format';

/** Intervalo entre leituras. A página só pede números enquanto está aberta. */
const REFRESH_MS = 2000;

type TaskManagerPageProps = {
  onClose: () => void;
  onError: (error: GloveError) => void;
};

/**
 * Os números do gerenciador de tarefas, lidos de novo a cada `REFRESH_MS` enquanto a página
 * está aberta, e na hora depois de suspender ou fechar uma aba.
 */
function useTaskList(onError: (error: GloveError) => void) {
  const [list, setList] = useState<TaskList | null>(null);
  const call = useGloveCall(onError);
  /** Muda depois de suspender ou fechar, para ler os números de novo na hora. */
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    const read = () => {
      window.glove.tasks.list().then(
        (result) => {
          if (!current) return;
          if (result.ok) setList(result.value);
          else onError(result.error);
        },
        () => {
          if (current) onError(COMMUNICATION_ERROR);
        },
      );
    };
    read();
    const timer = setInterval(read, REFRESH_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [onError, version]);

  const act = async (request: Promise<Result<void>>) => {
    if ((await call(request)) !== null) setVersion((value) => value + 1);
  };

  return {
    list,
    suspend: (target: TaskTarget) => void act(window.glove.tasks.suspend(target)),
    close: (target: TaskTarget) => void act(window.glove.tasks.close(target)),
  };
}

type TaskTableProps = {
  list: TaskList;
  onSuspend: (target: TaskTarget) => void;
  onClose: (target: TaskTarget) => void;
};

/** A tabela: o processo do navegador, uma linha por aba e o total. */
function TaskTable({ list, onSuspend, onClose }: TaskTableProps) {
  const text = t.taskManager;
  return (
    <table className="task-table">
      <thead>
        <tr>
          <th scope="col">{text.columns.tab}</th>
          <th scope="col">{text.columns.memory}</th>
          <th scope="col">{text.columns.cpu}</th>
          <th scope="col">
            <span className="visually-hidden">{text.columns.actions}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr className="task-browser">
          <th scope="row">{text.browser}</th>
          <td>{formatMemory(list.browser.memoryKb)}</td>
          <td>{formatCpu(list.browser.cpuPercent)}</td>
          <td />
        </tr>
        {list.tabs.map((row) => (
          <TaskItem
            key={`${String(row.windowId)}:${String(row.tabId)}`}
            row={row}
            onSuspend={onSuspend}
            onClose={onClose}
          />
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{text.total}</th>
          <td>{formatMemory(list.total.memoryKb)}</td>
          <td>{formatCpu(list.total.cpuPercent)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
}

/** Gerenciador de tarefas (FEAT-031, RF-RES-05): memória e CPU de cada aba, suspender e fechar. */
export function TaskManagerPage({ onClose, onError }: TaskManagerPageProps) {
  const text = t.taskManager;
  const tasks = useTaskList(onError);

  useEscape(onClose, { ignoreShift: true });

  return (
    <main className="settings-page task-manager-page" aria-labelledby="task-manager-title">
      <div className="settings-content">
        <PageHead
          id="task-manager-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />
        <p className="history-note">{text.note}</p>
        {tasks.list === null ? (
          <p className="history-note">{text.loading}</p>
        ) : (
          <TaskTable list={tasks.list} onSuspend={tasks.suspend} onClose={tasks.close} />
        )}
      </div>
    </main>
  );
}

function TaskItem({
  row,
  onSuspend,
  onClose,
}: {
  row: TaskRow;
  onSuspend: (target: TaskTarget) => void;
  onClose: (target: TaskTarget) => void;
}) {
  const text = t.taskManager;
  const name = taskName(row);
  const target = { windowId: row.windowId, tabId: row.tabId };
  return (
    <tr>
      <th scope="row">
        <span className="task-name">{name}</span>
        <small>
          {[text.state[row.state], row.isActive && text.active, row.sharedProcess && text.shared]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </th>
      <td>{formatMemory(row.memoryKb)}</td>
      <td>{formatCpu(row.cpuPercent)}</td>
      <td className="task-actions">
        {row.state === 'running' && !row.isActive && (
          <button
            type="button"
            aria-label={text.suspendLabel(name)}
            onClick={() => {
              onSuspend(target);
            }}
          >
            {text.suspend}
          </button>
        )}
        <button
          type="button"
          aria-label={text.closeLabel(name)}
          onClick={() => {
            onClose(target);
          }}
        >
          {text.closeTab}
        </button>
      </td>
    </tr>
  );
}

function taskName(row: TaskRow): string {
  const text = t.taskManager;
  if (row.isPrivate && !row.title && !row.url) return text.privateTab;
  if (row.state === 'new') return text.newTab;
  return row.title || row.url || text.untitled;
}
