import { Folder, Pencil, Trash2 } from 'lucide-react';
import type { RefObject } from 'react';
import type { BookmarkNode } from '../../../contracts/bookmarks';
import { t } from '../../i18n';
import { hostOf } from '../../shared/host-of';
import { linkClickHandlers } from '../../shared/new-tab-click';
import { showLinkMenu } from '../../shared/show-link-menu';
import { LookalikeWarning } from '../../shared/LookalikeWarning';
import { useReturnFocus } from '../../shared/use-return-focus';
import { folderChoices } from './bookmark-tree';
import { TitleForm } from './TitleForm';
import type { BookmarksModel } from './use-bookmarks';

/** Os controles que recebem o foco quando a linha deles (ou a anterior) sai da pasta aberta. */
const MOVE = 'move';
const REMOVE = 'remove';

type BookmarkRowProps = {
  node: BookmarkNode;
  model: BookmarksModel;
  /** Na busca (FEAT-157), a pasta onde o item mora; fora dela, `undefined`. */
  where?: string | undefined;
  /** A linha sendo renomeada e a pasta pedindo confirmação para apagar: uma de cada por vez. */
  renamingId: number | null;
  confirmingId: number | null;
  onRename: (id: number | null) => void;
  onConfirm: (id: number | null) => void;
  onOpenUrl: (url: string) => void;
  /** Ctrl+clique ou clique do meio num favorito (FEAT-153): a página continua aberta. */
  onOpenInNewTab: (url: string) => void;
  /** Chamado antes de uma ação que tira a linha da pasta aberta, para o foco não se perder. */
  onLeave: (pressed: HTMLElement, kind: string) => void;
};

/** Um favorito ou uma pasta da pasta aberta, com mover, renomear e apagar. */
export function BookmarkRow(props: BookmarkRowProps) {
  const { node, model, renamingId, confirmingId, onRename, onConfirm, onOpenUrl, onLeave } = props;
  const { onOpenInNewTab, where } = props;
  const text = t.bookmarks;
  const isRenaming = renamingId === node.id;
  const isConfirming = confirmingId === node.id;
  // FEAT-140: o lápis e a lixeira recebem o foco de volta quando o campo ou a confirmação fecha.
  const renameRef = useReturnFocus<HTMLButtonElement>(isRenaming);
  const removeRef = useReturnFocus<HTMLButtonElement>(isConfirming);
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
          where={where}
          onOpen={() => {
            if (node.kind === 'folder') model.openFolder(node.id);
            else if (node.url) onOpenUrl(node.url);
          }}
          onOpenInNewTab={() => {
            if (node.url) onOpenInNewTab(node.url);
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
            onClick={(event) => {
              onLeave(event.currentTarget, REMOVE);
              stopConfirming();
              void model.change(window.glove.bookmarks.remove(node.id));
            }}
          >
            {text.confirmRemove}
          </button>
          {/* Apagar a pasta leva tudo o que há nela: o foco começa no lado seguro. */}
          <button type="button" autoFocus onClick={stopConfirming}>
            {text.cancel}
          </button>
        </span>
      )}
      {!isConfirming && !isRenaming && (
        <RowActions
          node={node}
          model={model}
          onRename={onRename}
          onConfirm={onConfirm}
          onLeave={onLeave}
          renameRef={renameRef}
          removeRef={removeRef}
        />
      )}
    </li>
  );
}

type RowActionsProps = Pick<
  BookmarkRowProps,
  'node' | 'model' | 'onRename' | 'onConfirm' | 'onLeave'
> & {
  renameRef: RefObject<HTMLButtonElement | null>;
  removeRef: RefObject<HTMLButtonElement | null>;
};

/** Mover para outra pasta, renomear e apagar. */
function RowActions(props: RowActionsProps) {
  const { node, model, onRename, onConfirm, onLeave, renameRef, removeRef } = props;
  const text = t.bookmarks;
  // A pasta do próprio item: na busca (FEAT-157) ele pode morar em qualquer uma.
  const { all } = model;
  const currentId = node.parentId;
  return (
    <span className="bookmarks-actions">
      <select
        aria-label={text.move(node.title)}
        value=""
        data-row-focus={MOVE}
        onChange={(event) => {
          const target = event.target.value;
          onLeave(event.currentTarget, MOVE);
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
        ref={renameRef}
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
        ref={removeRef}
        className="icon-button"
        aria-label={text.remove(node.title)}
        data-row-focus={REMOVE}
        onClick={(event) => {
          // Pasta pede confirmação: apaga tudo o que há nela.
          if (node.kind === 'folder') {
            onConfirm(node.id);
            return;
          }
          onLeave(event.currentTarget, REMOVE);
          void model.change(window.glove.bookmarks.remove(node.id));
        }}
      >
        <Trash2 size={14} />
      </button>
    </span>
  );
}

function BookmarkEntry({
  node,
  where,
  onOpen,
  onOpenInNewTab,
}: {
  node: BookmarkNode;
  where: string | undefined;
  onOpen: () => void;
  onOpenInNewTab: () => void;
}) {
  if (node.kind === 'folder') {
    return (
      <button
        type="button"
        className="history-open bookmarks-folder"
        aria-label={t.bookmarks.openFolder(node.title)}
        data-folder-id={node.id}
        data-row-entry
        onClick={onOpen}
      >
        <span className="history-title">
          <Folder size={15} aria-hidden="true" /> {node.title}
        </span>
        <BookmarkWhere where={where} />
      </button>
    );
  }
  return (
    <button
      type="button"
      className="history-open"
      title={node.url ?? ''}
      data-row-entry
      {...linkClickHandlers(onOpen, onOpenInNewTab)}
      onContextMenu={(event) => {
        if (node.url) showLinkMenu(event, node.url);
      }}
    >
      <span className="history-title">{node.title}</span>
      {/* FEAT-100: o domínio em Punycode não diz nada; o aviso diz que é disfarce. */}
      {node.lookalike ? (
        <LookalikeWarning lookalike={node.lookalike} />
      ) : (
        <small>{node.url ? hostOf(node.url) : ''}</small>
      )}
      <BookmarkWhere where={where} />
    </button>
  );
}

/** "em Leitura / Artigos", só nos achados da busca (FEAT-157). */
function BookmarkWhere({ where }: { where: string | undefined }) {
  if (where === undefined) return null;
  return <small className="bookmarks-where">{t.bookmarks.where(where)}</small>;
}
