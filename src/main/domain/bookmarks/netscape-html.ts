import type { BookmarkNode } from '../../../contracts/bookmarks';
import { MAX_BOOKMARK_TITLE_LENGTH } from '../../../contracts/bookmarks';
import { MAX_ADDRESS_LENGTH } from '../../../contracts/limits';

/**
 * Formato de arquivo de favoritos que todos os navegadores importam e exportam (o "Netscape
 * Bookmark File"). Só a estrutura que importa é lida: pastas (`<H3>`), favoritos (`<A HREF>`)
 * e o aninhamento (`<DL>`). Todo o resto é ignorado.
 */

export type ImportedBookmark =
  | { kind: 'folder'; title: string; children: ImportedBookmark[] }
  | { kind: 'bookmark'; title: string; url: string };

/** Mais que isto num arquivo é recusado: protege a memória e o tempo de importação. */
export const MAX_IMPORTED_ITEMS = 20_000;
/** Pastas mais fundas que isto entram no nível de cima. */
const MAX_DEPTH = 32;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#')) {
      const code =
        entity[1]?.toLowerCase() === 'x'
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanTitle(raw: string): string {
  return decodeEntities(raw.replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_BOOKMARK_TITLE_LENGTH);
}

/** Só endereços da web entram: `javascript:`, `file:` e afins são descartados. */
export function bookmarkUrl(value: string): string | null {
  if (value.length > MAX_ADDRESS_LENGTH) return null;
  try {
    const url = new URL(value);
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return null;
    return url.href;
  } catch {
    return null;
  }
}

const TOKEN =
  /<dl\b[^>]*>|<\/dl\s*>|<h3\b[^>]*>([\s\S]*?)<\/h3\s*>|<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
const HREF = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

export type ParseResult =
  { ok: true; items: ImportedBookmark[]; count: number } | { ok: false; reason: 'too-many' };

/** Lê um arquivo de favoritos. Itens inválidos são pulados sem interromper o resto. */
export function parseBookmarksHtml(html: string): ParseResult {
  const root: ImportedBookmark[] = [];
  const stack: ImportedBookmark[][] = [];
  let current = root;
  /** Pasta lida por último: o próximo `<DL>` abre o conteúdo dela. */
  let pendingFolder: ImportedBookmark[] | null = null;
  let count = 0;

  for (const match of html.matchAll(TOKEN)) {
    const token = match[0].toLowerCase();
    if (token.startsWith('<dl')) {
      // Todo `<DL>` empilha, para o `</DL>` dele voltar ao lugar certo. O da raiz e os que
      // passam da profundidade máxima continuam no nível atual.
      stack.push(current);
      if (pendingFolder && stack.length <= MAX_DEPTH) current = pendingFolder;
      pendingFolder = null;
    } else if (token.startsWith('</dl')) {
      current = stack.pop() ?? root;
      pendingFolder = null;
    } else if (token.startsWith('<h3')) {
      const children: ImportedBookmark[] = [];
      current.push({ kind: 'folder', title: cleanTitle(match[1] ?? ''), children });
      pendingFolder = children;
      count++;
    } else {
      pendingFolder = null;
      const href = HREF.exec(match[2] ?? '');
      const raw = href ? decodeEntities(href[1] ?? href[2] ?? href[3] ?? '').trim() : '';
      const url = bookmarkUrl(raw);
      if (!url) continue;
      current.push({ kind: 'bookmark', title: cleanTitle(match[3] ?? '') || url, url });
      count++;
    }
    if (count > MAX_IMPORTED_ITEMS) return { ok: false, reason: 'too-many' };
  }
  return { ok: true, items: root, count };
}

/** Gera o arquivo de favoritos a partir da árvore guardada, na ordem em que ela vem. */
export function exportBookmarksHtml(nodes: readonly BookmarkNode[]): string {
  const children = new Map<number | null, BookmarkNode[]>();
  for (const node of nodes) {
    const siblings = children.get(node.parentId) ?? [];
    siblings.push(node);
    children.set(node.parentId, siblings);
  }
  const lines = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>Bookmarks</TITLE>',
    '<H1>Bookmarks</H1>',
  ];
  const write = (parentId: number | null, depth: number) => {
    const indent = '    '.repeat(depth);
    lines.push(`${indent}<DL><p>`);
    for (const node of children.get(parentId) ?? []) {
      if (node.kind === 'folder') {
        lines.push(`${indent}    <DT><H3>${escapeHtml(node.title)}</H3>`);
        write(node.id, depth + 1);
      } else if (node.url) {
        lines.push(
          `${indent}    <DT><A HREF="${escapeHtml(node.url)}">${escapeHtml(node.title)}</A>`,
        );
      }
    }
    lines.push(`${indent}</DL><p>`);
  };
  write(null, 0);
  return `${lines.join('\n')}\n`;
}
