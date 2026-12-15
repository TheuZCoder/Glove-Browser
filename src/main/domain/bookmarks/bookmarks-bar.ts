/**
 * Barra de favoritos (FEAT-162, RF-DAT-15). Esta regra só decide o que a barra mostra e o que o
 * menu de uma pasta lista; o repositório lê a árvore e o adaptador do Electron desenha o menu.
 */
import {
  MAX_BOOKMARKS_BAR_ITEMS,
  type BookmarkNode,
  type BookmarksBarItem,
} from '../../../contracts/bookmarks';
import { recentlyClosedLabel } from '../tab-menu/tab-menu';

/** Um menu nativo com mais do que isto fica lento de abrir e impossível de ler. */
export const FOLDER_MENU_ITEM_LIMIT = 500;
/** Submenus mais fundos que isto ficam só na página de favoritos. */
export const FOLDER_MENU_DEPTH_LIMIT = 8;

export type FolderMenuEntry =
  | { kind: 'bookmark'; label: string; url: string }
  | { kind: 'folder'; label: string; children: FolderMenuEntry[] };

type Tree = ReadonlyMap<number | null, readonly BookmarkNode[]>;

/** Os filhos de cada pasta, na ordem em que o repositório entrega (pasta, posição). */
function childrenByParent(nodes: readonly BookmarkNode[]): Tree {
  const tree = new Map<number | null, BookmarkNode[]>();
  for (const node of nodes) {
    const siblings = tree.get(node.parentId);
    if (siblings) siblings.push(node);
    else tree.set(node.parentId, [node]);
  }
  return tree;
}

/** Os itens da raiz, até `MAX_BOOKMARKS_BAR_ITEMS`; o resto fica em "Todos os favoritos". */
export function bookmarksBarItems(nodes: readonly BookmarkNode[]): BookmarksBarItem[] {
  const root = childrenByParent(nodes).get(null) ?? [];
  return root
    .slice(0, MAX_BOOKMARKS_BAR_ITEMS)
    .map(({ id, kind, title, url }) => ({ id, kind, title, url }));
}

/** O rótulo curto de um item no menu nativo, como nas outras listas de páginas. */
function labelOf({ title, url }: BookmarkNode): string {
  return recentlyClosedLabel({ title, url: url ?? '' });
}

/**
 * O que o menu da pasta `folderId` lista (`null` é a raiz): favoritos e subpastas na ordem da
 * página, até `FOLDER_MENU_ITEM_LIMIT` itens e `FOLDER_MENU_DEPTH_LIMIT` níveis. `null` se a
 * pasta não existe mais (apagada em outra janela).
 */
export function folderMenuEntries(
  nodes: readonly BookmarkNode[],
  folderId: number | null,
): FolderMenuEntry[] | null {
  if (folderId !== null && !nodes.some((node) => node.id === folderId && node.kind === 'folder')) {
    return null;
  }
  const tree = childrenByParent(nodes);
  const budget = { left: FOLDER_MENU_ITEM_LIMIT };
  return entriesOf(tree, folderId, 1, budget);
}

function entriesOf(
  tree: Tree,
  folderId: number | null,
  depth: number,
  budget: { left: number },
): FolderMenuEntry[] {
  const entries: FolderMenuEntry[] = [];
  for (const node of tree.get(folderId) ?? []) {
    if (budget.left <= 0) break;
    const entry = entryOf(tree, node, depth, budget);
    if (entry) entries.push(entry);
  }
  return entries;
}

function entryOf(
  tree: Tree,
  node: BookmarkNode,
  depth: number,
  budget: { left: number },
): FolderMenuEntry | null {
  if (node.kind === 'bookmark') {
    if (!node.url) return null;
    budget.left--;
    return { kind: 'bookmark', label: labelOf(node), url: node.url };
  }
  // Uma pasta funda demais some do menu: o item dela levaria a um submenu sempre vazio.
  if (depth >= FOLDER_MENU_DEPTH_LIMIT) return null;
  budget.left--;
  return {
    kind: 'folder',
    label: labelOf(node),
    children: entriesOf(tree, node.id, depth + 1, budget),
  };
}
