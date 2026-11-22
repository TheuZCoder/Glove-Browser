import type { BookmarkRepository } from './ports';
import { bookmarkUrl } from '../domain/bookmarks/netscape-html';

export type ToggleBookmarkDependencies = {
  bookmarks: Pick<BookmarkRepository, 'isBookmarked' | 'add' | 'removeUrl'>;
  /** A página da aba ativa; `null` na nova guia ou na página de erro. */
  activePage: () => { url: string; title: string } | null;
  publish: () => void;
};

/**
 * Estrela da barra de endereço e Ctrl+D (FEAT-020): favorita a página da aba ativa na raiz
 * ou, se ela já é favorita, tira de todas as pastas. Fora da web não faz nada.
 */
export function toggleBookmark({ bookmarks, activePage, publish }: ToggleBookmarkDependencies) {
  const page = activePage();
  const url = page ? bookmarkUrl(page.url) : null;
  if (!page || !url) return;
  if (bookmarks.isBookmarked(url)) bookmarks.removeUrl(url);
  else bookmarks.add({ parentId: null, title: page.title, url });
  publish();
}
