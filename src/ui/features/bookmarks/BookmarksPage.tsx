import { useState } from 'react';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import { useFocusAfterRemoval } from '../../shared/use-focus-after-removal';
import { useOpenInNewTab } from '../../shared/new-tab-click';
import { useReturnFocus } from '../../shared/use-return-focus';
import { BookmarkRow } from './BookmarkRow';
import { BookmarksSearchBox, BookmarksSearchNote } from './BookmarksSearch';
import { BookmarksToolbar } from './BookmarksToolbar';
import { TitleForm } from './TitleForm';
import { useBookmarks } from './use-bookmarks';
import { useFolderFocus } from './use-folder-focus';

type BookmarksPageProps = {
  onClose: () => void;
  onOpen: (url: string) => void;
  onError: (error: GloveError) => void;
};

/**
 * Página de favoritos (FEAT-020, RF-DAT-02). Mostra uma pasta por vez, como um gerenciador de
 * arquivos.
 */
export function BookmarksPage({ onClose, onOpen, onError }: BookmarksPageProps) {
  const text = t.bookmarks;
  const model = useBookmarks(onError);
  const openInNewTab = useOpenInNewTab(onError);
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  useEscape(onClose);
  const { all, children, currentId, path, isSearching, rows } = model;
  // FEAT-140: o foco fica na lista quando uma linha sai e volta a "Nova pasta" quando o campo fecha.
  // `all` só muda quando a árvore é lida de novo, depois da mudança feita no principal.
  const { containerRef, mark } = useFocusAfterRemoval<HTMLElement>(all);
  const newFolderRef = useReturnFocus<HTMLButtonElement>(creating);
  // FEAT-143: abrir ou subir de pasta leva o foco para a lista, não para o começo da página.
  useFolderFocus(containerRef, all, currentId);

  return (
    <main className="settings-page bookmarks-page" aria-labelledby="bookmarks-title">
      <div className="settings-content">
        <PageHead
          id="bookmarks-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />
        <p className="history-note">{text.note}</p>
        <BookmarksSearchBox model={model} />
        <BookmarksToolbar
          model={model}
          newFolderRef={newFolderRef}
          onNewFolder={() => {
            // A pasta nova nasce na pasta aberta: a busca sai para mostrar onde ela entrou.
            model.setQuery('');
            setCreating(true);
          }}
        />
        <p className="history-note" role="status">
          {model.status}
        </p>

        <section
          ref={containerRef}
          aria-label={isSearching ? text.searchResults : (path.at(-1)?.title ?? text.root)}
        >
          <BookmarksSearchNote model={model} />
          {creating && (
            <TitleForm
              label={text.newFolderName}
              submitLabel={text.create}
              showPlaceholder
              onSubmit={(title) => {
                setCreating(false);
                void model.change(window.glove.bookmarks.createFolder(currentId, title.trim()));
              }}
              onCancel={() => {
                setCreating(false);
              }}
            />
          )}
          {model.isLoaded && !isSearching && children.length === 0 && !creating && (
            <p className="settings-empty" tabIndex={-1} data-empty-focus>
              {text.empty}
            </p>
          )}
          <ul className="settings-list history-list bookmarks-list">
            {rows.map(({ node, where }) => (
              <BookmarkRow
                key={node.id}
                node={node}
                where={where}
                model={model}
                renamingId={renamingId}
                confirmingId={confirmingId}
                onRename={setRenamingId}
                onConfirm={setConfirmingId}
                onOpenUrl={onOpen}
                onOpenInNewTab={openInNewTab}
                onLeave={mark}
              />
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
