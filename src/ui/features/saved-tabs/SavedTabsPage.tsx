import { Globe2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SavedTab, SavedTabGroup } from '../../../contracts/saved-tabs';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { hostOf } from '../../shared/host-of';
import { useEscape } from '../../shared/use-escape';
import { useFocusAfterRemoval } from '../../shared/use-focus-after-removal';
import { usePolledRead } from '../../shared/use-polled-read';

/** Outra janela pode guardar ou abrir abas; relê de vez em quando, só com a página aberta. */
const REFRESH_MS = 30_000;

const listSavedTabs = () => window.glove.savedTabs.list();

type SavedTabsPageProps = {
  isPrivate: boolean;
  onClose: () => void;
  onError: (error: GloveError) => void;
};

/**
 * Abas guardadas (FEAT-120). A lista é lida do principal ao abrir e depois de cada ação; nada
 * fica na UI com a página fechada. Abrir uma aba a tira da lista e a põe esperando na barra,
 * sem carregar até o usuário ir para ela (FEAT-102).
 */
export function SavedTabsPage({ isPrivate, onClose, onError }: SavedTabsPageProps) {
  const text = t.savedTabs;
  const [version, setVersion] = useState(0);
  const groups = usePolledRead<SavedTabGroup[]>(listSavedTabs, onError, REFRESH_MS, version);
  const { containerRef, mark } = useFocusAfterRemoval<HTMLDivElement>(groups);

  // Ctrl+Shift+G com a lista já aberta guarda mais abas: lê de novo.
  useEffect(
    () =>
      window.glove.browser.onOpenSavedTabs(() => {
        setVersion((value) => value + 1);
      }),
    [],
  );

  useEscape(onClose);

  /** Abre ou apaga abas; `pressed` diz para onde o foco vai quando a linha sair (FEAT-134). */
  const act: TabAction = (kind, tabIds, pressed) => {
    mark(pressed, kind);
    const call =
      kind === 'open' ? window.glove.savedTabs.open(tabIds) : window.glove.savedTabs.remove(tabIds);
    void call.then((result) => {
      if (!result.ok) onError(result.error);
      setVersion((value) => value + 1);
    });
  };

  return (
    <main className="settings-page history-page saved-tabs-page" aria-labelledby="saved-tabs-title">
      <div className="settings-content" ref={containerRef}>
        <PageHead
          id="saved-tabs-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />
        <p className="history-note">{isPrivate ? text.privateNote : text.note}</p>
        {groups?.length === 0 && (
          <p className="settings-empty" tabIndex={-1} data-empty-focus>
            {text.empty}
          </p>
        )}
        {groups?.map((group) => (
          <SavedTabGroupSection key={group.id} group={group} act={act} />
        ))}
      </div>
    </main>
  );
}

type TabAction = (kind: 'open' | 'remove', tabIds: number[], pressed: HTMLElement) => void;

function SavedTabGroupSection({ group, act }: { group: SavedTabGroup; act: TabAction }) {
  const text = t.savedTabs;
  const label = text.group(group.savedAt, group.tabs.length);
  const ids = group.tabs.map(({ id }) => id);
  return (
    <section aria-label={label}>
      <div className="saved-tabs-head">
        <h2>{label}</h2>
        <button
          type="button"
          aria-label={text.openAllLabel(label)}
          onClick={(event) => {
            act('open', ids, event.currentTarget);
          }}
        >
          {text.openAll}
        </button>
        <button
          type="button"
          className="secondary"
          aria-label={text.removeAllLabel(label)}
          onClick={(event) => {
            act('remove', ids, event.currentTarget);
          }}
        >
          {text.removeAll}
        </button>
      </div>
      <ul className="settings-list history-list">
        {group.tabs.map((tab) => (
          <SavedTabItem
            key={tab.id}
            tab={tab}
            onOpen={(pressed) => {
              act('open', [tab.id], pressed);
            }}
            onRemove={(pressed) => {
              act('remove', [tab.id], pressed);
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function SavedTabItem({
  tab,
  onOpen,
  onRemove,
}: {
  tab: SavedTab;
  onOpen: (pressed: HTMLElement) => void;
  onRemove: (pressed: HTMLElement) => void;
}) {
  const title = tab.title || tab.url;
  return (
    <li>
      {tab.favicon ? (
        <img className="saved-tab-icon" src={tab.favicon} alt="" width={16} height={16} />
      ) : (
        <Globe2 className="saved-tab-icon" size={16} aria-hidden="true" />
      )}
      <button
        type="button"
        className="history-open"
        title={tab.url}
        data-row-focus="open"
        onClick={(event) => {
          onOpen(event.currentTarget);
        }}
      >
        <span className="history-title">{title}</span>
        <small>{hostOf(tab.url)}</small>
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={t.savedTabs.remove(title)}
        data-row-focus="remove"
        onClick={(event) => {
          onRemove(event.currentTarget);
        }}
      >
        <Trash2 size={15} />
      </button>
    </li>
  );
}
