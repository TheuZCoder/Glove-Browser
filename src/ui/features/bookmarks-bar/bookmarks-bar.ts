import type { BookmarksBarItem } from '../../../contracts/bookmarks';

const NOTHING: readonly BookmarksBarItem[] = [];

/**
 * O que a barra desenha (FEAT-162). Com a tela compartilhada (FEAT-061) ela fica vazia, na mesma
 * altura, para a página não pular e os sites favoritos não aparecerem para quem assiste.
 */
export function visibleBarItems(
  items: readonly BookmarksBarItem[] | null,
  presenting: boolean,
): readonly BookmarksBarItem[] {
  return presenting || !items ? NOTHING : items;
}

/** O título do botão; sem título, o site do endereço. */
export function barItemLabel({ title, url }: BookmarksBarItem, untitled: string): string {
  const clean = title.trim();
  if (clean) return clean;
  try {
    return url ? new URL(url).host || url : untitled;
  } catch {
    return url ?? untitled;
  }
}
