import { useEffect, useState } from 'react';
import { MAX_BACKUP_PASSWORD_LENGTH, MIN_BACKUP_PASSWORD_LENGTH } from '../../../contracts/backup';
import type { Result } from '../../../contracts/result';
import type { SyncStatus } from '../../../contracts/sync';
import { t } from '../../i18n';
import { StatusMessage, useSaveStatus, type SaveStatus } from './save-status';

const text = t.settings.sync;
type Run = (request: Promise<Result<SyncStatus>>) => void;

/**
 * Pasta de sincronização (FEAT-112): o usuário escolhe uma pasta que ele já sincroniza com o
 * outro computador, e o Glove grava nela o backup cifrado e junta o que vier de lá.
 */
export function SyncSection() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const saving = useSaveStatus();

  useEffect(() => {
    void window.glove.sync.status().then((result) => {
      if (result.ok) setStatus(result.value);
    });
  }, []);

  const run: Run = (request) => {
    void saving
      .track(request, () => null)
      .then((next) => {
        if (next) setStatus(next);
      });
  };
  const shown: SaveStatus = saving.isBusy ? { kind: 'done', text: text.busy } : saving.status;

  return (
    <section aria-labelledby="settings-sync">
      <h3 id="settings-sync">{text.title}</h3>
      <p className="settings-note">{text.note}</p>
      {status?.folder ? (
        <SyncOn
          status={status}
          folder={status.folder}
          busy={saving.isBusy}
          run={run}
          shown={shown}
        />
      ) : (
        <SyncOff busy={saving.isBusy} run={run} shown={shown} onEdit={saving.reset} />
      )}
    </section>
  );
}

function SyncOn({
  status,
  folder,
  busy,
  run,
  shown,
}: {
  status: SyncStatus;
  folder: string;
  busy: boolean;
  run: Run;
  shown: SaveStatus;
}) {
  const state = status.problem
    ? text.problems[status.problem]
    : status.lastSyncAt
      ? text.lastSync(new Date(status.lastSyncAt).toLocaleString('pt-BR'))
      : text.never;
  return (
    <div className="clear-data" data-testid="sync-status">
      <p>{text.folder(folder)}</p>
      <p className={status.problem ? 'settings-warning' : ''}>{state}</p>
      <div className="clear-data-actions">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            run(window.glove.sync.now());
          }}
        >
          {text.now}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            run(window.glove.sync.disable());
          }}
        >
          {text.stop}
        </button>
        <StatusMessage status={shown} />
      </div>
    </div>
  );
}

function SyncOff({
  busy,
  run,
  shown,
  onEdit,
}: {
  busy: boolean;
  run: Run;
  shown: SaveStatus;
  onEdit: () => void;
}) {
  const [password, setPassword] = useState('');
  return (
    <div className="clear-data">
      <label className="clear-data-field">
        {text.password}
        <input
          type="password"
          value={password}
          maxLength={MAX_BACKUP_PASSWORD_LENGTH}
          autoComplete="new-password"
          spellCheck={false}
          onChange={(event) => {
            setPassword(event.target.value);
            onEdit();
          }}
        />
      </label>
      <small className="clear-data-hint">{text.hint}</small>
      <div className="clear-data-actions">
        <button
          type="button"
          disabled={password.length < MIN_BACKUP_PASSWORD_LENGTH || busy}
          onClick={() => {
            run(window.glove.sync.enable(password));
          }}
        >
          {text.choose}
        </button>
        <StatusMessage status={shown} />
      </div>
    </div>
  );
}
