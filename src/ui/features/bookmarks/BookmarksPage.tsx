import { X } from 'lucide-react';
import { useState } from 'react';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { useEscape } from '../../shared/use-escape';
import { BookmarkRow } from './BookmarkRow';
import { BookmarksToolbar } from './BookmarksToolbar';
import { TitleForm } from './TitleForm';
import { useBookmarks } from './use-bookmarks';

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
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  useEscape(onClose);
  const { children, currentId, path } = model;

  return (
    <main className="settings-page bookmarks-page" aria-labelledby="bookmarks-title">
      <div className="settings-content">
        <header className="settings-head">
          <h1 id="bookmarks-title">{text.title}</h1>
          <button type="button" className="icon-button" aria-label={text.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <p className="history-note">{text.note}</p>
        <BookmarksToolbar
          model={model}
          onNewFolder={() => {
            setCreating(true);
          }}
        />
        <p className="history-note" role="status">
          {model.status}
        </p>

        <section aria-label={path.at(-1)?.title ?? text.root}>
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
          {model.isLoaded && children.length === 0 && !creating && (
            <p className="settings-empty">{text.empty}</p>
          )}
          <ul className="settings-list history-list bookmarks-list">
            {children.map((node) => (
              <BookmarkRow
                key={node.id}
                node={node}
                model={model}
                renamingId={renamingId}
                confirmingId={confirmingId}
                onRename={setRenamingId}
                onConfirm={setConfirmingId}
                onOpenUrl={onOpen}
              />
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
