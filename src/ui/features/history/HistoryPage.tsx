import { Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HistoryEntry } from '../../../contracts/history';
import type { GloveError, Result } from '../../../contracts/result';
import { t } from '../../i18n';
import { daysAgo, groupByDay } from './history-days';

/** Espera depois da última tecla antes de buscar, para não buscar a cada letra. */
const SEARCH_DELAY_MS = 150;

type HistoryPageProps = {
  isPrivate: boolean;
  onClose: () => void;
  onOpen: (url: string) => void;
  onError: (error: GloveError) => void;
};

const COMMUNICATION_ERROR: GloveError = {
  code: 'INTERNAL',
  message: 'Falha de comunicação com o processo principal.',
};

/**
 * Página de histórico (FEAT-019, RF-DAT-01). Como a de configurações, cobre a área da página
 * (BUG-001). Busca no principal a cada mudança no texto; os dados não ficam na UI.
 */
export function HistoryPage({ isPrivate, onClose, onOpen, onError }: HistoryPageProps) {
  const text = t.history;
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  /** "Hoje" e "Ontem" contam a partir de quando a página abriu. */
  const [openedAt] = useState(() => Date.now());
  /** Só a resposta da busca mais recente vale; as anteriores chegam atrasadas e são ignoradas. */
  const latestSearch = useRef(0);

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

  const search = useCallback(
    async (searchText: string, before: number | null) => {
      const id = ++latestSearch.current;
      const result = await call(window.glove.history.search(searchText, before));
      if (!result || id !== latestSearch.current) return;
      setEntries((current) => (before === null ? result.entries : [...current, ...result.entries]));
      setHasMore(result.hasMore);
      setLoaded(true);
    },
    [call],
  );

  useEffect(() => {
    const timer = setTimeout(() => void search(query, null), query ? SEARCH_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
    };
  }, [query, search]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  const remove = async (id: number) => {
    if ((await call(window.glove.history.remove(id))) === null) return;
    setEntries((current) => current.filter((entry) => entry.id !== id));
  };

  const clear = async () => {
    setConfirmingClear(false);
    if ((await call(window.glove.history.clear())) === null) return;
    latestSearch.current++;
    setEntries([]);
    setHasMore(false);
  };

  const days = useMemo(() => groupByDay(entries), [entries]);
  const lastVisit = entries.at(-1)?.visitedAt ?? null;

  return (
    <main className="settings-page history-page" aria-labelledby="history-title">
      <div className="settings-content">
        <header className="settings-head">
          <h1 id="history-title">{text.title}</h1>
          <button type="button" className="icon-button" aria-label={text.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <p className="history-note">{isPrivate ? text.privateNote : text.localNote}</p>

        <div className="history-tools">
          <label className="history-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label={text.searchLabel}
              placeholder={text.searchPlaceholder}
              value={query}
              maxLength={200}
              autoFocus
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </label>
          {confirmingClear ? (
            <div className="history-confirm" role="group" aria-label={text.confirmClearQuestion}>
              <span>{text.confirmClearQuestion}</span>
              <button type="button" className="danger" onClick={() => void clear()}>
                {text.confirmClear}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingClear(false);
                }}
              >
                {text.cancel}
              </button>
            </div>
          ) : (
            entries.length > 0 &&
            !query && (
              <button
                type="button"
                className="history-clear"
                onClick={() => {
                  setConfirmingClear(true);
                }}
              >
                {text.clear}
              </button>
            )
          )}
        </div>

        {loaded && entries.length === 0 && (
          <p className="settings-empty">{query ? text.noResults : text.empty}</p>
        )}
        {days.map((day) => {
          const label = text.day(day.start, daysAgo(day.start, openedAt));
          return (
            <section key={day.key} aria-label={label}>
              <h2>{label}</h2>
              <ul className="settings-list history-list">
                {day.entries.map((entry) => (
                  <HistoryItem
                    key={entry.id}
                    entry={entry}
                    onOpen={onOpen}
                    onRemove={(id) => void remove(id)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
        {hasMore && lastVisit !== null && (
          <button
            type="button"
            className="history-more"
            onClick={() => void search(query, lastVisit)}
          >
            {text.loadMore}
          </button>
        )}
      </div>
    </main>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function HistoryItem({
  entry,
  onOpen,
  onRemove,
}: {
  entry: HistoryEntry;
  onOpen: (url: string) => void;
  onRemove: (id: number) => void;
}) {
  const title = entry.title || entry.url;
  return (
    <li>
      <span className="history-time">{t.history.time(entry.visitedAt)}</span>
      <button
        type="button"
        className="history-open"
        title={entry.url}
        onClick={() => {
          onOpen(entry.url);
        }}
      >
        <span className="history-title">{title}</span>
        <small>{hostOf(entry.url)}</small>
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={t.history.remove(title)}
        onClick={() => {
          onRemove(entry.id);
        }}
      >
        <Trash2 size={15} />
      </button>
    </li>
  );
}
