import { Globe2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SavedTab, SavedTabGroup } from '../../../contracts/saved-tabs';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { hostOf } from '../../shared/host-of';
import { useEscape } from '../../shared/use-escape';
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

  // Ctrl+Shift+G com a lista já aberta guarda mais abas: lê de novo.
  useEffect(
    () =>
      window.glove.browser.onOpenSavedTabs(() => {
        setVersion((value) => value + 1);
      }),
    [],
  );

  useEscape(onClose);

  const act = (call: Promise<{ ok: true } | { ok: false; error: GloveError }>) => {
    void call.then((result) => {
      if (!result.ok) onError(result.error);
      setVersion((value) => value + 1);
    });
  };
  const ids = (tabs: readonly SavedTab[]) => tabs.map(({ id }) => id);

  return (
    <main className="settings-page history-page saved-tabs-page" aria-labelledby="saved-tabs-title">
      <div className="settings-content">
        <PageHead
          id="saved-tabs-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />
        <p className="history-note">{isPrivate ? text.privateNote : text.note}</p>
        {groups?.length === 0 && <p className="settings-empty">{text.empty}</p>}
        {groups?.map((group) => {
          const label = text.group(group.savedAt, group.tabs.length);
          return (
            <section key={group.id} aria-label={label}>
              <div className="saved-tabs-head">
                <h2>{label}</h2>
                <button
                  type="button"
                  aria-label={text.openAllLabel(label)}
                  onClick={() => {
                    act(window.glove.savedTabs.open(ids(group.tabs)));
                  }}
                >
                  {text.openAll}
                </button>
                <button
                  type="button"
                  className="secondary"
                  aria-label={text.removeAllLabel(label)}
                  onClick={() => {
                    act(window.glove.savedTabs.remove(ids(group.tabs)));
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
                    onOpen={() => {
                      act(window.glove.savedTabs.open([tab.id]));
                    }}
                    onRemove={() => {
                      act(window.glove.savedTabs.remove([tab.id]));
                    }}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}

function SavedTabItem({
  tab,
  onOpen,
  onRemove,
}: {
  tab: SavedTab;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const title = tab.title || tab.url;
  return (
    <li>
      {tab.favicon ? (
        <img className="saved-tab-icon" src={tab.favicon} alt="" width={16} height={16} />
      ) : (
        <Globe2 className="saved-tab-icon" size={16} aria-hidden="true" />
      )}
      <button type="button" className="history-open" title={tab.url} onClick={onOpen}>
        <span className="history-title">{title}</span>
        <small>{hostOf(tab.url)}</small>
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={t.savedTabs.remove(title)}
        onClick={onRemove}
      >
        <Trash2 size={15} />
      </button>
    </li>
  );
}
