import { useCallback, useState } from 'react';
import type { PermissionUse } from '../../../contracts/permission-diary';
import { t } from '../../i18n';
import { usePolledRead } from '../../shared/use-polled-read';

/** Muda devagar: ler a cada 10 s basta enquanto as configurações estão abertas. */
const REFRESH_MS = 10_000;

/** Diário de permissões (FEAT-062): quando cada site usou o quê, e por quanto tempo. */
export function PermissionDiarySection() {
  const text = t.settings.diary;
  const [failed, setFailed] = useState(false);
  const read = useCallback(() => window.glove.permissions.diary(), []);
  const onError = useCallback(() => {
    setFailed(true);
  }, []);
  const diary = usePolledRead(read, onError, REFRESH_MS);

  return (
    <section aria-labelledby="settings-permission-diary">
      <h3 id="settings-permission-diary">{text.title}</h3>
      <p className="settings-note">{text.note}</p>
      {diary === null && !failed && <p className="settings-empty">{text.loading}</p>}
      {diary?.uses.length === 0 && <p className="settings-empty">{text.empty}</p>}
      {diary && diary.uses.length > 0 && <UseList uses={diary.uses} />}
    </section>
  );
}

function UseList({ uses }: { uses: readonly PermissionUse[] }) {
  const text = t.settings;
  return (
    <ul className="settings-list" aria-label={text.diary.title}>
      {uses.map(({ site, kind, startedAt, endedAt }, index) => (
        <li key={`${site}:${kind}:${String(startedAt)}:${String(index)}`}>
          <span>
            {site}
            <small>
              {text.permissions.kinds[kind]}:{' '}
              {endedAt === null
                ? text.diary.inUse(startedAt)
                : text.diary.period(startedAt, endedAt)}
            </small>
          </span>
        </li>
      ))}
    </ul>
  );
}
