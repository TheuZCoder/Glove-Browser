import { X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { GloveError, Result } from '../../../contracts/result';
import type { TaskList, TaskRow, TaskTarget } from '../../../contracts/tasks';
import { t } from '../../i18n';
import { formatCpu, formatMemory } from './task-format';

/** Intervalo entre leituras. A página só pede números enquanto está aberta. */
const REFRESH_MS = 2000;

type TaskManagerPageProps = {
  onClose: () => void;
  onError: (error: GloveError) => void;
};

const COMMUNICATION_ERROR: GloveError = {
  code: 'INTERNAL',
  message: 'Falha de comunicação com o processo principal.',
};

/** Gerenciador de tarefas (FEAT-031, RF-RES-05): memória e CPU de cada aba, suspender e fechar. */
export function TaskManagerPage({ onClose, onError }: TaskManagerPageProps) {
  const text = t.taskManager;
  const [list, setList] = useState<TaskList | null>(null);

  const call = useCallback(
    async <T,>(request: Promise<Result<T>>): Promise<T | null> => {
      try {
        const result = await request;
        if (result.ok) return result.value;
        onError(result.error);
      } catch {
        onError(COMMUNICATION_ERROR);
      }
      return null;
    },
    [onError],
  );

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

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.shiftKey) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  const act = async (request: Promise<Result<void>>) => {
    if ((await call(request)) !== null) setVersion((value) => value + 1);
  };

  return (
    <main className="settings-page task-manager-page" aria-labelledby="task-manager-title">
      <div className="settings-content">
        <header className="settings-head">
          <h1 id="task-manager-title">{text.title}</h1>
          <button type="button" className="icon-button" aria-label={text.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <p className="history-note">{text.note}</p>
        {list === null ? (
          <p className="history-note">{text.loading}</p>
        ) : (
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
                  onSuspend={(target) => void act(window.glove.tasks.suspend(target))}
                  onClose={(target) => void act(window.glove.tasks.close(target))}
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
