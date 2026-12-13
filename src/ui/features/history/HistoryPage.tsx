import { ListFilter, Search, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState, type RefObject } from 'react';
import type { HistoryEntry } from '../../../contracts/history';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import { hostOf } from '../../shared/host-of';
import { showLinkMenu } from '../../shared/show-link-menu';
import { LookalikeWarning } from '../../shared/LookalikeWarning';
import { useGloveCall } from '../../shared/use-command';
import { useFocusAfterRemoval } from '../../shared/use-focus-after-removal';
import { linkClickHandlers, useOpenInNewTab } from '../../shared/new-tab-click';
import { daysAgo, groupByDay } from './history-days';
import { HistorySiteFilter } from './HistorySiteFilter';
import { useHistorySearch } from './use-history-search';

type HistoryPageProps = {
  isPrivate: boolean;
  onClose: () => void;
  onOpen: (url: string) => void;
  onError: (error: GloveError) => void;
};

/**
 * Página de histórico (FEAT-019, RF-DAT-01). Como a de configurações, cobre a área da página
 * (BUG-001). Busca no principal a cada mudança no texto; os dados não ficam na UI.
 */
export function HistoryPage({ isPrivate, onClose, onOpen, onError }: HistoryPageProps) {
  const text = t.history;
  const [query, setQuery] = useState('');
  /** "Mais deste site" (FEAT-156): só as páginas deste site; `null` mostra todas. */
  const [site, setSite] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const history = useHistorySearch({ query, site }, useGloveCall(onError));
  const { entries } = history;
  const { containerRef, mark } = useFocusAfterRemoval<HTMLDivElement>(entries);
  const openInNewTab = useOpenInNewTab(onError);

  useEscape(onClose);

  return (
    <main className="settings-page history-page" aria-labelledby="history-title">
      <div className="settings-content" ref={containerRef}>
        <PageHead id="history-title" title={text.title} closeLabel={text.close} onClose={onClose} />
        <p className="history-note">{isPrivate ? text.privateNote : text.localNote}</p>

        <div className="history-tools">
          <HistorySearchBox inputRef={searchRef} query={query} onChange={setQuery} />
          <ClearHistory
            available={entries.length > 0 && !query && site === null}
            onClear={(pressed) => {
              mark(pressed, 'remove');
              void history.clear();
            }}
          />
        </div>
        {site !== null && (
          <HistorySiteFilter
            key={site}
            site={site}
            canClear={entries.length > 0 && !query}
            onShowAll={() => {
              setSite(null);
            }}
            onClear={() => {
              void history.clearSite(site).then((cleared) => {
                if (!cleared) return;
                setSite(null);
                searchRef.current?.focus();
              });
            }}
          />
        )}
        <HistoryResultsNote
          filtered={query !== '' || site !== null}
          count={entries.length}
          canLoadMore={history.canLoadMore}
          isCurrent={history.isCurrent}
          loaded={history.loaded}
        />
        <HistoryDays
          entries={entries}
          onOpen={onOpen}
          onOpenInNewTab={openInNewTab}
          onShowSite={site === null ? setSite : undefined}
          onRemove={(id, pressed) => {
            mark(pressed);
            void history.remove(id);
          }}
        />
        {history.canLoadMore && (
          <button type="button" className="history-more" onClick={history.loadMore}>
            {text.loadMore}
          </button>
        )}
      </div>
    </main>
  );
}

function HistorySearchBox({
  inputRef,
  query,
  onChange,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onChange: (query: string) => void;
}) {
  const text = t.history;
  return (
    <label className="history-search">
      <Search size={16} aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        aria-label={text.searchLabel}
        placeholder={text.searchPlaceholder}
        value={query}
        maxLength={200}
        autoFocus
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </label>
  );
}

/**
 * O anúncio de quantas páginas a busca ou o filtro acharam, para o leitor de tela, e o aviso de
 * lista vazia, que recebe o foco quando a última linha sai.
 */
function HistoryResultsNote({
  filtered,
  count,
  canLoadMore,
  isCurrent,
  loaded,
}: {
  filtered: boolean;
  count: number;
  canLoadMore: boolean;
  isCurrent: boolean;
  loaded: boolean;
}) {
  const text = t.history;
  return (
    <>
      <span role="status" className="visually-hidden">
        {filtered && isCurrent ? text.found(count, canLoadMore) : ''}
      </span>
      {loaded && count === 0 && (
        <p className="settings-empty" tabIndex={-1} data-empty-focus>
          {filtered ? text.noResults : text.empty}
        </p>
      )}
    </>
  );
}

type HistoryRowActions = {
  onOpen: (url: string) => void;
  /** Ctrl+clique ou clique do meio (FEAT-153): a página do histórico continua aberta. */
  onOpenInNewTab: (url: string) => void;
  /** "Mais deste site" (FEAT-156); some com o filtro já ligado. */
  onShowSite: ((site: string) => void) | undefined;
  onRemove: (id: number, pressed: HTMLElement) => void;
};

/** As páginas agrupadas por dia, da mais recente para a mais antiga. */
function HistoryDays({ entries, ...actions }: { entries: HistoryEntry[] } & HistoryRowActions) {
  /** "Hoje" e "Ontem" contam a partir de quando a página abriu. */
  const [openedAt] = useState(() => Date.now());
  const days = useMemo(() => groupByDay(entries), [entries]);
  return days.map((day) => {
    const label = t.history.day(day.start, daysAgo(day.start, openedAt));
    return (
      <section key={day.key} aria-label={label}>
        <h2>{label}</h2>
        <ul className="settings-list history-list">
          {day.entries.map((entry) => (
            <HistoryItem key={entry.id} entry={entry} {...actions} />
          ))}
        </ul>
      </section>
    );
  });
}

/**
 * "Apagar histórico", com a confirmação no lugar do botão. O botão só aparece quando há o que
 * apagar e nenhuma busca; a confirmação já aberta continua até a resposta.
 */
function ClearHistory({
  available,
  onClear,
}: {
  available: boolean;
  onClear: (pressed: HTMLElement) => void;
}) {
  const text = t.history;
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    if (!available) return null;
    return (
      <button
        type="button"
        className="history-clear"
        onClick={() => {
          setConfirming(true);
        }}
      >
        {text.clear}
      </button>
    );
  }
  return (
    <div className="history-confirm" role="group" aria-label={text.confirmClearQuestion}>
      <span>{text.confirmClearQuestion}</span>
      <button
        type="button"
        className="danger"
        onClick={(event) => {
          setConfirming(false);
          onClear(event.currentTarget);
        }}
      >
        {text.confirmClear}
      </button>
      <button
        type="button"
        onClick={() => {
          setConfirming(false);
        }}
      >
        {text.cancel}
      </button>
    </div>
  );
}

function HistoryItem({
  entry,
  onOpen,
  onOpenInNewTab,
  onShowSite,
  onRemove,
}: { entry: HistoryEntry } & HistoryRowActions) {
  const { site } = entry;
  const title = entry.title || entry.url;
  return (
    <li>
      <span className="history-time">{t.history.time(entry.visitedAt)}</span>
      <button
        type="button"
        className="history-open"
        title={entry.url}
        {...linkClickHandlers(
          () => {
            onOpen(entry.url);
          },
          () => {
            onOpenInNewTab(entry.url);
          },
        )}
        onContextMenu={(event) => {
          showLinkMenu(event, entry.url);
        }}
      >
        <span className="history-title">{title}</span>
        {/* FEAT-100: o domínio em Punycode não diz nada; o aviso diz que é disfarce. */}
        {entry.lookalike ? (
          <LookalikeWarning lookalike={entry.lookalike} />
        ) : (
          <small>{hostOf(entry.url)}</small>
        )}
      </button>
      {site !== undefined && onShowSite && (
        <button
          type="button"
          className="icon-button"
          aria-label={t.history.moreFromSite(site)}
          title={t.history.moreFromSite(site)}
          onClick={() => {
            onShowSite(site);
          }}
        >
          <ListFilter size={15} />
        </button>
      )}
      <button
        type="button"
        className="icon-button"
        aria-label={t.history.remove(title)}
        data-row-focus="remove"
        onClick={(event) => {
          onRemove(entry.id, event.currentTarget);
        }}
      >
        <Trash2 size={15} />
      </button>
    </li>
  );
}
