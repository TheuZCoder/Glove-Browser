import type { BookmarkNode } from '../../../contracts/bookmarks';
import type { ImportedBookmark } from '../bookmarks/netscape-html';

/**
 * Favoritos da pasta de sincronização (FEAT-112). Cada item vira uma chave: o tipo, o caminho de
 * pastas e o endereço. A junção é a de três lados, com a última sincronização como base:
 * fica o que os dois lados têm, e o que um lado criou depois dela; some o que um lado apagou.
 * Renomear uma pasta é apagar a antiga e criar a nova.
 */
export type BookmarkEntry = {
  kind: 'folder' | 'bookmark';
  /** Títulos das pastas até o item; numa pasta, inclui o título dela. */
  path: readonly string[];
  title: string;
  url: string | null;
};

export function entryKey({ kind, path, url }: BookmarkEntry): string {
  return JSON.stringify([kind, path, url ?? '']);
}

/** As chaves dos favoritos do Glove, com o id de cada uma (para apagar). */
export function entriesOfNodes(
  nodes: readonly BookmarkNode[],
): Map<string, BookmarkEntry & { ids: number[] }> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const pathOf = (node: BookmarkNode | undefined, seen = new Set<number>()): string[] => {
    if (!node || seen.has(node.id)) return [];
    seen.add(node.id);
    const parent = node.parentId === null ? [] : pathOf(byId.get(node.parentId), seen);
    return node.kind === 'folder' ? [...parent, node.title] : parent;
  };
  const entries = new Map<string, BookmarkEntry & { ids: number[] }>();
  for (const node of nodes) {
    const entry: BookmarkEntry = {
      kind: node.kind,
      path: pathOf(node),
      title: node.title,
      url: node.kind === 'bookmark' ? node.url : null,
    };
    const key = entryKey(entry);
    const known = entries.get(key);
    if (known) known.ids.push(node.id);
    else entries.set(key, { ...entry, ids: [node.id] });
  }
  return entries;
}

/** As chaves de uma árvore lida do HTML do arquivo. */
export function entriesOfTree(items: readonly ImportedBookmark[]): Map<string, BookmarkEntry> {
  const entries = new Map<string, BookmarkEntry>();
  const walk = (children: readonly ImportedBookmark[], path: readonly string[]) => {
    for (const item of children) {
      if (item.kind === 'folder') {
        const folderPath = [...path, item.title];
        const entry: BookmarkEntry = {
          kind: 'folder',
          path: folderPath,
          title: item.title,
          url: null,
        };
        entries.set(entryKey(entry), entry);
        walk(item.children, folderPath);
      } else {
        const entry: BookmarkEntry = { kind: 'bookmark', path, title: item.title, url: item.url };
        entries.set(entryKey(entry), entry);
      }
    }
  };
  walk(items, []);
  return entries;
}

export type BookmarkMerge = {
  /** Chaves que ficam depois da junção: a base da próxima vez. */
  keys: string[];
  /** O que entra neste computador, pastas antes do que vai dentro delas. */
  add: BookmarkEntry[];
  /** Chaves daqui que saem: o outro lado apagou. */
  remove: string[];
};

/** Uma pasta vem antes dos itens de dentro dela, que têm o mesmo caminho. */
const depthOf = ({ kind, path }: BookmarkEntry) => path.length + (kind === 'bookmark' ? 0.5 : 0);

/** Junção de três lados. Sem base (primeira vez), é a união dos dois lados. */
export function mergeBookmarks(
  local: ReadonlyMap<string, BookmarkEntry>,
  remote: ReadonlyMap<string, BookmarkEntry>,
  base: ReadonlySet<string>,
): BookmarkMerge {
  const keeps = (key: string) => {
    const inLocal = local.has(key);
    const inRemote = remote.has(key);
    return (inLocal && inRemote) || ((inLocal || inRemote) && !base.has(key));
  };
  const keys = [...new Set([...local.keys(), ...remote.keys()])].filter(keeps);
  const add = [...remote]
    .filter(([key]) => !local.has(key) && keeps(key))
    .map(([, entry]) => entry)
    .sort((a, b) => depthOf(a) - depthOf(b));
  const remove = [...local.keys()].filter((key) => !keeps(key));
  return { keys, add, remove };
}
