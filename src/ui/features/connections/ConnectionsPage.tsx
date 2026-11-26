import { useCallback } from 'react';
import type { ConnectionEntry, ConnectionsState } from '../../../contracts/connections';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import { usePolledRead } from '../../shared/use-polled-read';

/** O navegador faz poucos pedidos; ler a cada 2 s basta para parecer ao vivo. */
const REFRESH_MS = 2000;

type ConnectionsPageProps = {
  onClose: () => void;
  onError: (error: GloveError) => void;
};

const timeFormat = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** "O que o Glove enviou" (FEAT-051): os pedidos do próprio navegador, ao vivo. */
export function ConnectionsPage({ onClose, onError }: ConnectionsPageProps) {
  const text = t.connections;
  const read = useCallback(() => window.glove.connections.list(), []);
  const state = usePolledRead(read, onError, REFRESH_MS);

  useEscape(onClose);

  return (
    <main className="settings-page connections-page" aria-labelledby="connections-title">
      <div className="settings-content">
        <PageHead
          id="connections-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />
        <p className="history-note">{text.note}</p>
        {state === null ? (
          <p className="history-note">{text.loading}</p>
        ) : (
          <Connections state={state} />
        )}
      </div>
    </main>
  );
}

function Connections({ state }: { state: ConnectionsState }) {
  const text = t.connections;
  const unexpected = state.entries.filter((entry) => entry.purpose === 'unexpected').length;
  return (
    <>
      {unexpected > 0 && (
        <p className="connections-warning" role="alert">
          {text.unexpectedWarning(unexpected)}
        </p>
      )}
      {state.entries.length === 0 ? (
        <p className="history-note">{text.empty}</p>
      ) : (
        <ConnectionTable entries={state.entries} />
      )}
      <section aria-labelledby="connections-standing">
        <h2 id="connections-standing">{text.standingTitle}</h2>
        <ul className="connections-standing">
          <li>
            {state.secureDnsServer === null
              ? text.systemDns
              : text.secureDns(state.secureDnsServer)}
          </li>
          <li>{text.filterUpdates(state.filterUpdatesEnabled)}</li>
          <li>{text.autoUpdate(state.autoUpdateEnabled)}</li>
        </ul>
      </section>
    </>
  );
}

function ConnectionTable({ entries }: { entries: readonly ConnectionEntry[] }) {
  const text = t.connections;
  return (
    <table className="task-table connections-table">
      <thead>
        <tr>
          <th scope="col">{text.columns.time}</th>
          <th scope="col">{text.columns.purpose}</th>
          <th scope="col">{text.columns.destination}</th>
          <th scope="col">{text.columns.outcome}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.id} data-unexpected={entry.purpose === 'unexpected'}>
            <td>{timeFormat.format(entry.at)}</td>
            <th scope="row">{text.purpose[entry.purpose]}</th>
            <td className="connections-destination">
              {entry.purpose === 'tor' ? text.torDestination : entry.destination}
            </td>
            <td>{text.outcome[entry.outcome]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
