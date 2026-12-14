import { useEffect, useState } from 'react';
import type { BookmarksBarItem } from '../../../contracts/bookmarks';
import { chromeHeight } from '../../../contracts/layout';

/**
 * Os itens da barra (FEAT-162), lidos do principal ao montar e quando `revision` muda (cada
 * gravação nos favoritos). Uma leitura que falhou deixa a lista de antes.
 */
export function useBookmarksBarItems(revision: number): readonly BookmarksBarItem[] | null {
  const [items, setItems] = useState<readonly BookmarksBarItem[] | null>(null);
  useEffect(() => {
    let current = true;
    void window.glove.bookmarks.bar().then((result) => {
      if (current && result.ok) setItems(result.value);
    });
    return () => {
      current = false;
    };
  }, [revision]);
  return items;
}

/** A moldura acima da página cresce com a barra; o CSS das páginas e painéis lê a variável. */
export function useChromeHeight(bookmarksBar: boolean): void {
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--chrome-height',
      `${String(chromeHeight(bookmarksBar))}px`,
    );
  }, [bookmarksBar]);
}
