import { ChevronDown, Folder, Globe } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { BookmarksBarItem } from '../../../contracts/bookmarks';
import { t } from '../../i18n';
import { linkClickHandlers } from '../../shared/new-tab-click';
import { showLinkMenu } from '../../shared/show-link-menu';
import { barItemLabel, visibleBarItems } from './bookmarks-bar';
import { useBookmarksBarItems } from './use-bookmarks-bar';

type BookmarksBarProps = {
  /** Muda a cada gravação nos favoritos: a barra lê a lista de novo. */
  revision: number;
  /** Tela compartilhada (FEAT-061): a barra fica vazia. */
  presenting: boolean;
  onOpen: (url: string) => void;
  onOpenInNewTab: (url: string) => void;
};

/** O menu nativo da pasta abre logo abaixo do botão (`id` nulo é a raiz). */
function showFolderMenu(id: number | null, event: MouseEvent<HTMLButtonElement>): void {
  const box = event.currentTarget.getBoundingClientRect();
  void window.glove.bookmarks.showFolderMenu(id, Math.round(box.left), Math.round(box.bottom));
}

function BookmarkButton({
  item,
  onOpen,
  onOpenInNewTab,
}: { item: BookmarksBarItem & { url: string } } & Pick<
  BookmarksBarProps,
  'onOpen' | 'onOpenInNewTab'
>) {
  const label = barItemLabel(item, t.bookmarksBar.untitled);
  const { url } = item;
  return (
    <button
      type="button"
      className="bookmarks-bar-item"
      title={`${label}\n${url}`}
      {...linkClickHandlers(
        () => {
          onOpen(url);
        },
        () => {
          onOpenInNewTab(url);
        },
      )}
      onContextMenu={(event) => {
        showLinkMenu(event, url);
      }}
    >
      <Globe size={14} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function FolderButton({ item }: { item: BookmarksBarItem }) {
  const label = barItemLabel(item, t.bookmarksBar.untitled);
  return (
    <button
      type="button"
      className="bookmarks-bar-item"
      title={label}
      aria-label={t.bookmarksBar.folder(label)}
      aria-haspopup="menu"
      onClick={(event) => {
        showFolderMenu(item.id, event);
      }}
    >
      <Folder size={14} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Barra de favoritos (FEAT-162, RF-DAT-15): os itens da raiz a um clique, abaixo da barra de
 * endereço. Só existe com a opção ligada; o que não cabe rola de lado e está em "Todos os
 * favoritos", sem medir nada ao redimensionar a janela.
 */
export function BookmarksBar(props: BookmarksBarProps) {
  const text = t.bookmarksBar;
  const items = useBookmarksBarItems(props.revision);
  const shown = visibleBarItems(items, props.presenting);
  return (
    <nav className="bookmarks-bar" aria-label={text.label} data-testid="bookmarks-bar">
      <ul className="bookmarks-bar-items">
        {shown.map((item) => (
          <li key={item.id}>
            {item.kind === 'folder' || item.url === null ? (
              <FolderButton item={item} />
            ) : (
              <BookmarkButton item={{ ...item, url: item.url }} {...props} />
            )}
          </li>
        ))}
      </ul>
      {items?.length === 0 && !props.presenting && (
        <span className="bookmarks-bar-empty">{text.empty}</span>
      )}
      {!props.presenting && (
        <button
          type="button"
          className="bookmarks-bar-item bookmarks-bar-all"
          title={text.allBookmarks}
          aria-label={text.allBookmarks}
          aria-haspopup="menu"
          onClick={(event) => {
            showFolderMenu(null, event);
          }}
        >
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      )}
    </nav>
  );
}
