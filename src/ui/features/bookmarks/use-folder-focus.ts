import { type RefObject, useLayoutEffect, useRef } from 'react';
import type { BookmarkNode } from '../../../contracts/bookmarks';
import { focusWasLost } from '../../shared/use-focus-after-removal';
import { childOnPathFrom } from './bookmark-tree';

/** O botão de abrir uma pasta da lista leva o id dela (`BookmarkRow`). */
const FOLDER_ID = 'data-folder-id';
/** O botão principal de cada linha: abrir o favorito ou a pasta (`BookmarkRow`). */
const ROW_ENTRY = 'data-row-entry';

/**
 * Foco do teclado ao trocar de pasta nos favoritos (FEAT-143, WCAG 2.4.3). Abrir uma pasta pela
 * lista, ou subir pela seta até a raiz, tira do lugar o botão apertado e o foco caía no `body`.
 *
 * Ao entrar numa pasta, o foco vai para a primeira linha dela (ou para o aviso de pasta vazia).
 * Ao subir, vai para a pasta de onde se veio, como num gerenciador de arquivos. Só age se o foco
 * se perdeu: na trilha, o botão apertado continua lá e o foco fica nele. Só reage à troca de
 * pasta; nada fica rodando.
 */
export function useFolderFocus(
  containerRef: RefObject<HTMLElement | null>,
  nodes: readonly BookmarkNode[],
  currentId: number | null,
): void {
  const previousId = useRef(currentId);

  useLayoutEffect(() => {
    const fromId = previousId.current;
    previousId.current = currentId;
    const container = containerRef.current;
    if (fromId === currentId || !container || !focusWasLost()) return;
    const cameFrom = childOnPathFrom(nodes, fromId, currentId);
    const target =
      (cameFrom === null
        ? null
        : container.querySelector<HTMLElement>(`[${FOLDER_ID}="${cameFrom}"]`)) ??
      container.querySelector<HTMLElement>(`[${ROW_ENTRY}]`) ??
      container.querySelector<HTMLElement>('[data-empty-focus]');
    target?.focus();
  }, [containerRef, nodes, currentId]);
}
