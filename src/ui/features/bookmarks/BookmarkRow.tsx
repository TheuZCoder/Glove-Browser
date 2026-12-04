import { Folder, Pencil, Trash2 } from 'lucide-react';
import type { BookmarkNode } from '../../../contracts/bookmarks';
import { t } from '../../i18n';
import { hostOf } from '../../shared/host-of';
import { LookalikeWarning } from '../../shared/LookalikeWarning';
import { folderChoices } from './bookmark-tree';
import { TitleForm } from './TitleForm';
import type { BookmarksModel } from './use-bookmarks';

type BookmarkRowProps = {
  node: BookmarkNode;
  model: BookmarksModel;
  /** A linha sendo renomeada e a pasta pedindo confirmação para apagar: uma de cada por vez. */
  renamingId: number | null;
  confirmingId: number | null;
  onRename: (id: number | null) => void;
  onConfirm: (id: number | null) => void;
  onOpenUrl: (url: string) => void;
};

/** Um favorito ou uma pasta da pasta aberta, com mover, renomear e apagar. */
export function BookmarkRow(props: BookmarkRowProps) {
  const { node, model, renamingId, confirmingId, onRename, onConfirm, onOpenUrl } = props;
  const text = t.bookmarks;
  const isRenaming = renamingId === node.id;
  const isConfirming = confirmingId === node.id;
  const stopRenaming = () => {
    onRename(null);
  };
  const stopConfirming = () => {
    onConfirm(null);
  };
  return (
    <li>
      {isRenaming ? (
        <TitleForm
          label={text.renameField}
          submitLabel={text.save}
          defaultValue={node.title}
          onSubmit={(title) => {
            stopRenaming();
            void model.change(window.glove.bookmarks.rename(node.id, title));
          }}
          onCancel={stopRenaming}
        />
      ) : (
        <BookmarkEntry
          node={node}
          onOpen={() => {
            if (node.kind === 'folder') model.openFolder(node.id);
            else if (node.url) onOpenUrl(node.url);
          }}
        />
      )}
      {isConfirming && (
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
              stopConfirming();
              void model.change(window.glove.bookmarks.remove(node.id));
            }}
          >
            {text.confirmRemove}
          </button>
          <button type="button" onClick={stopConfirming}>
            {text.cancel}
          </button>
        </span>
      )}
      {!isConfirming && !isRenaming && (
        <RowActions node={node} model={model} onRename={onRename} onConfirm={onConfirm} />
      )}
    </li>
  );
}

/** Mover para outra pasta, renomear e apagar. */
function RowActions({
  node,
  model,
  onRename,
  onConfirm,
}: Pick<BookmarkRowProps, 'node' | 'model' | 'onRename' | 'onConfirm'>) {
  const text = t.bookmarks;
  const { all, currentId } = model;
  return (
    <span className="bookmarks-actions">
      <select
        aria-label={text.move(node.title)}
        value=""
        onChange={(event) => {
          const target = event.target.value;
          void model.change(
            window.glove.bookmarks.move(node.id, target === 'root' ? null : Number(target)),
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
          onRename(node.id);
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
          if (node.kind === 'folder') onConfirm(node.id);
          else void model.change(window.glove.bookmarks.remove(node.id));
        }}
      >
        <Trash2 size={14} />
      </button>
    </span>
  );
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
      {/* FEAT-100: o domínio em Punycode não diz nada; o aviso diz que é disfarce. */}
      {node.lookalike ? (
        <LookalikeWarning lookalike={node.lookalike} />
      ) : (
        <small>{node.url ? hostOf(node.url) : ''}</small>
      )}
    </button>
  );
}
