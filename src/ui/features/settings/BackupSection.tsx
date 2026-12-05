import { useState } from 'react';
import { MAX_BACKUP_PASSWORD_LENGTH, MIN_BACKUP_PASSWORD_LENGTH } from '../../../contracts/backup';
import { t } from '../../i18n';
import { StatusMessage, useSaveStatus } from './save-status';

/**
 * Backup cifrado (FEAT-111): favoritos, configurações e regras pessoais num arquivo `.glove`
 * com senha. A senha não fica guardada em lugar nenhum: sem ela, o arquivo não abre.
 */
export function BackupSection() {
  const text = t.settings.backup;
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const saving = useSaveStatus();
  const longEnough = password.length >= MIN_BACKUP_PASSWORD_LENGTH;
  const canExport = longEnough && password === confirmation && !saving.isBusy;

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    saving.reset();
  };

  function exportBackup(): void {
    void saving.track(window.glove.backup.export(password), ({ exported }) =>
      exported ? text.exported : null,
    );
  }

  function importBackup(): void {
    void saving.track(window.glove.backup.import(password), ({ restored }) =>
      restored ? text.restored(restored.bookmarks, restored.rules + restored.lists) : null,
    );
  }

  return (
    <section aria-labelledby="settings-backup">
      <h3 id="settings-backup">{text.title}</h3>
      <p className="settings-note">{text.note}</p>
      <div className="clear-data">
        <PasswordField label={text.password} value={password} onChange={edit(setPassword)} />
        <PasswordField
          label={text.confirmation}
          value={confirmation}
          onChange={edit(setConfirmation)}
        />
        <small className="clear-data-hint">
          {longEnough && password !== confirmation && confirmation !== ''
            ? text.mismatch
            : text.hint}
        </small>
        <div className="clear-data-actions">
          <button type="button" disabled={!canExport} onClick={exportBackup}>
            {text.export}
          </button>
          <button type="button" disabled={password === '' || saving.isBusy} onClick={importBackup}>
            {text.import}
          </button>
          <StatusMessage
            status={saving.isBusy ? { kind: 'done', text: text.busy } : saving.status}
          />
        </div>
      </div>
    </section>
  );
}

function PasswordField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="clear-data-field">
      {label}
      <input
        type="password"
        value={value}
        maxLength={MAX_BACKUP_PASSWORD_LENGTH}
        autoComplete="new-password"
        spellCheck={false}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </label>
  );
}
