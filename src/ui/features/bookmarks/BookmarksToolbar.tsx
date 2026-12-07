import { ArrowUp, FolderPlus } from 'lucide-react';
import type { RefObject } from 'react';
import { t } from '../../i18n';
import type { BookmarksModel } from './use-bookmarks';

type BookmarksToolbarProps = {
  model: BookmarksModel;
  /** Recebe o foco de volta quando o campo de pasta nova fecha (FEAT-140). */
  newFolderRef: RefObject<HTMLButtonElement | null>;
  onNewFolder: () => void;
};

/** O caminho até a pasta aberta e os botões de pasta nova, importar e exportar. */
export function BookmarksToolbar({ model, newFolderRef, onNewFolder }: BookmarksToolbarProps) {
  const text = t.bookmarks;
  const { sources } = model;
  return (
    <>
      <div className="history-tools">
        <FolderPath model={model} />
        <button ref={newFolderRef} type="button" onClick={onNewFolder}>
          <FolderPlus size={14} aria-hidden="true" /> {text.newFolder}
        </button>
        <button type="button" onClick={() => void model.importFile()}>
          {text.importFile}
        </button>
        <button type="button" onClick={() => void model.showSources()}>
          {text.importBrowser}
        </button>
        <button type="button" onClick={() => void model.exportFile()}>
          {text.exportFile}
        </button>
      </div>
      {sources && sources.length > 0 && (
        <div className="history-tools" role="group" aria-label={text.chooseSource}>
          <span>{text.chooseSource}</span>
          {sources.map((source) => (
            <button key={source.id} type="button" onClick={() => void model.importFrom(source)}>
              {source.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** Raiz / pasta / subpasta, com o botão de subir um nível. */
function FolderPath({ model }: { model: BookmarksModel }) {
  const text = t.bookmarks;
  const { currentId, path, openFolder } = model;
  return (
    <nav className="bookmarks-path" aria-label={text.breadcrumb}>
      {currentId !== null && (
        <button
          type="button"
          className="icon-button"
          aria-label={text.up}
          onClick={() => {
            openFolder(path.at(-2)?.id ?? null);
          }}
        >
          <ArrowUp size={16} />
        </button>
      )}
      <button
        type="button"
        className="bookmarks-crumb"
        onClick={() => {
          openFolder(null);
        }}
      >
        {text.root}
      </button>
      {path.map((folder) => (
        <span key={folder.id}>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            className="bookmarks-crumb"
            aria-current={folder.id === currentId ? 'location' : undefined}
            onClick={() => {
              openFolder(folder.id);
            }}
          >
            {folder.title}
          </button>
        </span>
      ))}
    </nav>
  );
}
