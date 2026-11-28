import { useCallback } from 'react';
import type { GloveError } from '../../../contracts/result';
import type { TrackerSighting } from '../../../contracts/trackers';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import { usePolledRead } from '../../shared/use-polled-read';

/** Muda devagar: ler a cada 10 s basta enquanto a página está aberta. */
const REFRESH_MS = 10_000;

type TrackersPageProps = {
  isPrivate: boolean;
  onClose: () => void;
  onError: (error: GloveError) => void;
};

/** "Quem te segue" (FEAT-056): os domínios barrados que apareceram em mais sites na semana. */
export function TrackersPage({ isPrivate, onClose, onError }: TrackersPageProps) {
  const text = t.trackers;
  const read = useCallback(() => window.glove.trackers.report(), []);
  const report = usePolledRead(read, onError, REFRESH_MS);

  useEscape(onClose);

  return (
    <main className="settings-page trackers-page" aria-labelledby="trackers-title">
      <div className="settings-content">
        <PageHead
          id="trackers-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />
        <p className="history-note">{isPrivate ? text.privateNote : text.note}</p>
        {report === null && <p className="history-note">{text.loading}</p>}
        {report?.trackers.length === 0 && <p className="history-note">{text.empty}</p>}
        {report && report.trackers.length > 0 && <TrackerList trackers={report.trackers} />}
      </div>
    </main>
  );
}

function TrackerList({ trackers }: { trackers: readonly TrackerSighting[] }) {
  const text = t.trackers;
  return (
    <ol className="tracker-list" aria-label={text.listLabel}>
      {trackers.map(({ tracker, sites, recentSites }) => (
        <li key={tracker}>
          <strong>{tracker}</strong>
          <span className="tracker-count">{text.seenOn(sites)}</span>
          <small>{text.examples(recentSites, sites)}</small>
        </li>
      ))}
    </ol>
  );
}
