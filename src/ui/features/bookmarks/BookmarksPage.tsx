import { ArrowUp, Folder, FolderPlus, Pencil, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type SubmitEvent } from 'react';
import type { BookmarkNode, BookmarkSource } from '../../../contracts/bookmarks';
import { MAX_BOOKMARK_TITLE_LENGTH } from '../../../contracts/bookmarks';
import type { GloveError, Result } from '../../../contracts/result';
import { t } from '../../i18n';
import { folderChoices, pathTo } from './bookmark-tree';

type BookmarksPageProps = {
  onClose: () => void;
  onOpen: (url: string) => void;
  onError: (error: GloveError) => void;
};

const COMMUNICATION_ERROR: GloveError = {
  code: 'INTERNAL',
  message: 'Falha de comunicação com o processo principal.',
};

/**
 * Página de favoritos (FEAT-020, RF-DAT-02). Mostra uma pasta por vez, como um gerenciador de
 * arquivos: a árvore é pedida ao principal ao abrir e depois de cada mudança, e some da
 * memória da UI quando a página fecha.
 */
export function BookmarksPage({ onClose, onOpen, onError }: BookmarksPageProps) {
  const text = t.bookmarks;
  const [nodes, setNodes] = useState<BookmarkNode[] | null>(null);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  /** Navegadores encontrados, quando o usuário pede para importar de um (FEAT-036). */
  const [sources, setSources] = useState<BookmarkSource[] | null>(null);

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

  const refresh = useCallback(async () => {
    const list = await call(window.glove.bookmarks.list());
    if (list) setNodes(list);
  }, [call]);

  useEffect(() => {
    let active = true;
    void call(window.glove.bookmarks.list()).then((list) => {
      if (active && list) setNodes(list);
    });
    return () => {
      active = false;
    };
  }, [call]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  const all = useMemo(() => nodes ?? [], [nodes]);
  // A pasta aberta pode ter sido apagada: volta para a raiz.
  const currentId = folderId !== null && all.some((node) => node.id === folderId) ? folderId : null;
  const children = all.filter((node) => node.parentId === currentId);
  const path = pathTo(all, currentId);

  const change = async (request: Promise<Result<void>>) => {
    if ((await call(request)) === null) return;
    await refresh();
  };

  const createFolder = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = titleOf(event.currentTarget).trim();
    setCreating(false);
    await change(window.glove.bookmarks.createFolder(currentId, title));
  };

  const importFile = async () => {
    const result = await call(window.glove.bookmarks.import());
    const imported = result?.imported;
    if (imported === null || imported === undefined) return;
    setStatus(text.imported(imported));
    await refresh();
  };

  const showSources = async () => {
    const found = await call(window.glove.bookmarks.sources());
    if (found === null) return;
    setSources(found);
    if (found.length === 0) setStatus(text.noSources);
  };

  const importFrom = async (source: BookmarkSource) => {
    const result = await call(window.glove.bookmarks.importFrom(source.id));
    const imported = result?.imported;
    if (imported === null || imported === undefined) return;
    setSources(null);
    setStatus(text.importedFrom(source.name, imported));
    await refresh();
  };

  const exportFile = async () => {
    const result = await call(window.glove.bookmarks.export());
    if (result?.exported) setStatus(text.exported);
  };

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

        <div className="history-tools">
          <nav className="bookmarks-path" aria-label={text.breadcrumb}>
            {currentId !== null && (
              <button
                type="button"
                className="icon-button"
                aria-label={text.up}
                onClick={() => {
                  setFolderId(path.at(-2)?.id ?? null);
                }}
              >
                <ArrowUp size={16} />
              </button>
            )}
            <button
              type="button"
              className="bookmarks-crumb"
              onClick={() => {
                setFolderId(null);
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
                    setFolderId(folder.id);
                  }}
                >
                  {folder.title}
                </button>
              </span>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              setCreating(true);
            }}
          >
            <FolderPlus size={14} aria-hidden="true" /> {text.newFolder}
          </button>
          <button type="button" onClick={() => void importFile()}>
            {text.importFile}
          </button>
          <button type="button" onClick={() => void showSources()}>
            {text.importBrowser}
          </button>
          <button type="button" onClick={() => void exportFile()}>
            {text.exportFile}
          </button>
        </div>
        {sources && sources.length > 0 && (
          <div className="history-tools" role="group" aria-label={text.chooseSource}>
            <span>{text.chooseSource}</span>
            {sources.map((source) => (
              <button key={source.id} type="button" onClick={() => void importFrom(source)}>
                {source.name}
              </button>
            ))}
          </div>
        )}
        <p className="history-note" role="status">
          {status}
        </p>

        <section aria-label={path.at(-1)?.title ?? text.root}>
          {creating && (
            <form className="bookmarks-form" onSubmit={(event) => void createFolder(event)}>
              <input
                name="title"
                aria-label={text.newFolderName}
                placeholder={text.newFolderName}
                maxLength={MAX_BOOKMARK_TITLE_LENGTH}
                autoFocus
              />
              <button type="submit">{text.create}</button>
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                }}
              >
                {text.cancel}
              </button>
            </form>
          )}
          {nodes !== null && children.length === 0 && !creating && (
            <p className="settings-empty">{text.empty}</p>
          )}
          <ul className="settings-list history-list bookmarks-list">
            {children.map((node) => (
              <li key={node.id}>
                {editingId === node.id ? (
                  <form
                    className="bookmarks-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const title = titleOf(event.currentTarget);
                      setEditingId(null);
                      void change(window.glove.bookmarks.rename(node.id, title));
                    }}
                  >
                    <input
                      name="title"
                      aria-label={text.renameField}
                      defaultValue={node.title}
                      maxLength={MAX_BOOKMARK_TITLE_LENGTH}
                      autoFocus
                    />
                    <button type="submit">{text.save}</button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                      }}
                    >
                      {text.cancel}
                    </button>
                  </form>
                ) : (
                  <BookmarkEntry
                    node={node}
                    onOpen={() => {
                      if (node.kind === 'folder') setFolderId(node.id);
                      else if (node.url) onOpen(node.url);
                    }}
                  />
                )}
                {confirmingId === node.id ? (
                  <span
                    className="history-confirm"
                    role="group"
                    aria-label={text.confirmRemoveFolder(node.title)}
                  >
                    <span>{text.confirmRemoveFolder(node.title)}</span>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        setConfirmingId(null);
                        void change(window.glove.bookmarks.remove(node.id));
                      }}
                    >
                      {text.confirmRemove}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingId(null);
                      }}
                    >
                      {text.cancel}
                    </button>
                  </span>
                ) : (
                  editingId !== node.id && (
                    <span className="bookmarks-actions">
                      <select
                        aria-label={text.move(node.title)}
                        value=""
                        onChange={(event) => {
                          const target = event.target.value;
                          void change(
                            window.glove.bookmarks.move(
                              node.id,
                              target === 'root' ? null : Number(target),
                            ),
                          );
                        }}
                      >
                        <option value="" disabled>
                          {text.moveHere}
                        </option>
                        {currentId !== null && <option value="root">{text.root}</option>}
                        {folderChoices(all, node.id, currentId).map((choice) => (
                          <option key={choice.id} value={choice.id}>
                            {choice.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={text.rename(node.title)}
                        onClick={() => {
                          setEditingId(node.id);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={text.remove(node.title)}
                        onClick={() => {
                          // Pasta pede confirmação: apaga tudo o que há nela.
                          if (node.kind === 'folder') setConfirmingId(node.id);
                          else void change(window.glove.bookmarks.remove(node.id));
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function titleOf(form: HTMLFormElement): string {
  const value = new FormData(form).get('title');
  return typeof value === 'string' ? value : '';
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function BookmarkEntry({ node, onOpen }: { node: BookmarkNode; onOpen: () => void }) {
  if (node.kind === 'folder') {
    return (
      <button
        type="button"
        className="history-open bookmarks-folder"
        aria-label={t.bookmarks.openFolder(node.title)}
        onClick={onOpen}
      >
        <span className="history-title">
          <Folder size={15} aria-hidden="true" /> {node.title}
        </span>
      </button>
    );
  }
  return (
    <button type="button" className="history-open" title={node.url ?? ''} onClick={onOpen}>
      <span className="history-title">{node.title}</span>
      <small>{node.url ? hostOf(node.url) : ''}</small>
    </button>
  );
}
