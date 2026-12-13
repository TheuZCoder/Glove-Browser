import type { BookmarkNode } from '../../../contracts/bookmarks';

/** As pastas da raiz até `folderId`, inclusive; vazio na raiz. */
export function pathTo(nodes: readonly BookmarkNode[], folderId: number | null): BookmarkNode[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const path: BookmarkNode[] = [];
  for (let at = folderId === null ? undefined : byId.get(folderId); at;) {
    // Uma árvore malformada não pode prender a UI num ciclo.
    if (path.includes(at)) break;
    path.unshift(at);
    at = at.parentId === null ? undefined : byId.get(at.parentId);
  }
  return path;
}

export type FolderChoice = { id: number; label: string };

/**
 * Pastas para onde `movingId` pode ir: nunca ela mesma, nem o que está dentro dela, nem a
 * pasta onde o item já está. O rótulo mostra o caminho ("Leitura / Artigos").
 */
export function folderChoices(
  nodes: readonly BookmarkNode[],
  movingId: number,
  currentId: number | null,
): FolderChoice[] {
  return nodes
    .filter((node) => node.kind === 'folder' && node.id !== currentId)
    .map((folder) => ({ folder, path: pathTo(nodes, folder.id) }))
    .filter(({ path }) => !path.some((step) => step.id === movingId))
    .map(({ folder, path }) => ({
      id: folder.id,
      label: path.map((step) => step.title).join(' / '),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

/**
 * Ao subir de `fromId` para `parentId`, a pasta de `parentId` por onde se passou: a filha dela
 * que contém (ou é) `fromId`. `null` quando não se subiu (entrou numa pasta ou saltou de lado).
 */
export function childOnPathFrom(
  nodes: readonly BookmarkNode[],
  fromId: number | null,
  parentId: number | null,
): number | null {
  return pathTo(nodes, fromId).find((step) => step.parentId === parentId)?.id ?? null;
}

/** Quantos achados a busca mostra; acima disso, a pessoa refina o texto (FEAT-157). */
export const MAX_BOOKMARK_MATCHES = 200;

export type BookmarkMatch = {
  node: BookmarkNode;
  /** Onde o item mora ("Leitura / Artigos"); vazio na raiz. */
  where: string;
};

/** Sem caixa e sem acento: "video" acha "Vídeos". */
function folded(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

function matchesAll(node: BookmarkNode, words: readonly string[]): boolean {
  const haystack = folded(`${node.title} ${node.url ?? ''}`);
  return words.every((word) => haystack.includes(word));
}

/**
 * Favoritos e pastas de toda a árvore cujo título ou endereço tem todas as palavras de `query`
 * (FEAT-157). Pastas vêm antes, depois os favoritos, cada grupo em ordem de título. Texto vazio
 * não acha nada: a página volta a mostrar a pasta aberta.
 */
export function searchBookmarks(nodes: readonly BookmarkNode[], query: string): BookmarkMatch[] {
  const words = folded(query).split(/\s+/u).filter(Boolean);
  if (words.length === 0) return [];
  return nodes
    .filter((node) => matchesAll(node, words))
    .sort(
      (a, b) =>
        Number(a.kind === 'bookmark') - Number(b.kind === 'bookmark') ||
        a.title.localeCompare(b.title, 'pt-BR'),
    )
    .slice(0, MAX_BOOKMARK_MATCHES)
    .map((node) => ({
      node,
      where: pathTo(nodes, node.parentId)
        .map((step) => step.title)
        .join(' / '),
    }));
}
