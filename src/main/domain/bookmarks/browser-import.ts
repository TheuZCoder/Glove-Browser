import { isRecord } from '../../../contracts/guards';
import type { BookmarkSourceId } from '../../../contracts/bookmarks';
import { MAX_BOOKMARK_TITLE_LENGTH } from '../../../contracts/bookmarks';
import {
  bookmarkUrl,
  MAX_IMPORTED_ITEMS,
  type ImportedBookmark,
  type ParseResult,
} from './netscape-html';

/**
 * Importar favoritos direto de outro navegador instalado (FEAT-036, RF-DAT-06). Só leitura:
 * o Glove nunca escreve nos arquivos do outro navegador.
 */

/** Pastas mais fundas que isto entram no nível de cima, como no HTML. */
const MAX_DEPTH = 32;

export type BrowserFamily = 'chromium' | 'firefox';

export type SourceLocation = {
  id: BookmarkSourceId;
  family: BrowserFamily;
  /**
   * Chromium: o arquivo `Bookmarks` do perfil padrão. Firefox: a pasta com `profiles.ini`.
   * Caminhos montados com `/`; a infraestrutura troca pelo separador do sistema.
   */
  path: string;
};

/**
 * Onde cada navegador guarda os favoritos do perfil padrão, a partir da pasta do usuário.
 * Só Windows e Linux (D-03). No Linux, o Firefox também pode vir pelo Snap ou pelo Flatpak.
 */
export function sourceLocations(platform: string, home: string): SourceLocation[] {
  const base = home.replace(/[\\/]+$/, '');
  if (platform === 'win32') {
    const local = `${base}/AppData/Local`;
    return [
      {
        id: 'chrome',
        family: 'chromium',
        path: `${local}/Google/Chrome/User Data/Default/Bookmarks`,
      },
      {
        id: 'edge',
        family: 'chromium',
        path: `${local}/Microsoft/Edge/User Data/Default/Bookmarks`,
      },
      {
        id: 'brave',
        family: 'chromium',
        path: `${local}/BraveSoftware/Brave-Browser/User Data/Default/Bookmarks`,
      },
      { id: 'chromium', family: 'chromium', path: `${local}/Chromium/User Data/Default/Bookmarks` },
      { id: 'firefox', family: 'firefox', path: `${base}/AppData/Roaming/Mozilla/Firefox` },
    ];
  }
  if (platform === 'linux') {
    const config = `${base}/.config`;
    return [
      { id: 'chrome', family: 'chromium', path: `${config}/google-chrome/Default/Bookmarks` },
      { id: 'edge', family: 'chromium', path: `${config}/microsoft-edge/Default/Bookmarks` },
      {
        id: 'brave',
        family: 'chromium',
        path: `${config}/BraveSoftware/Brave-Browser/Default/Bookmarks`,
      },
      { id: 'chromium', family: 'chromium', path: `${config}/chromium/Default/Bookmarks` },
      { id: 'firefox', family: 'firefox', path: `${base}/.mozilla/firefox` },
      { id: 'firefox', family: 'firefox', path: `${base}/snap/firefox/common/.mozilla/firefox` },
      {
        id: 'firefox',
        family: 'firefox',
        path: `${base}/.var/app/org.mozilla.firefox/.mozilla/firefox`,
      },
    ];
  }
  return [];
}

function title(raw: unknown, fallback: string): string {
  const text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  return (text || fallback).slice(0, MAX_BOOKMARK_TITLE_LENGTH);
}

class Counter {
  count = 0;
  tooMany = false;
  add(): boolean {
    if (this.count >= MAX_IMPORTED_ITEMS) {
      this.tooMany = true;
      return false;
    }
    this.count += 1;
    return true;
  }
}

/** Raízes do arquivo `Bookmarks` do Chromium, com o nome que a pasta recebe no Glove. */
const CHROMIUM_ROOTS = [
  ['bookmark_bar', 'Barra de favoritos'],
  ['other', 'Outros favoritos'],
  ['synced', 'Favoritos do celular'],
] as const;

/** Lê o JSON do arquivo `Bookmarks` do Chrome, Edge, Brave e Chromium. */
export function parseChromiumBookmarks(json: unknown): ParseResult {
  const counter = new Counter();
  const walk = (nodes: unknown, depth: number, into: ImportedBookmark[]): void => {
    if (!Array.isArray(nodes)) return;
    const list: readonly unknown[] = nodes;
    for (const node of list) {
      if (!isRecord(node)) continue;
      const { type, name, url, children } = node;
      if (type === 'url' && typeof url === 'string') {
        const href = bookmarkUrl(url);
        if (href && counter.add())
          into.push({ kind: 'bookmark', title: title(name, href), url: href });
      } else if (type === 'folder') {
        if (depth >= MAX_DEPTH) {
          walk(children, depth, into);
        } else if (counter.add()) {
          const folder: ImportedBookmark[] = [];
          into.push({ kind: 'folder', title: title(name, 'Pasta'), children: folder });
          walk(children, depth + 1, folder);
        }
      }
    }
  };
  const roots = isRecord(json) && isRecord(json.roots) ? json.roots : {};
  const items: ImportedBookmark[] = [];
  for (const [key, name] of CHROMIUM_ROOTS) {
    const root = roots[key];
    if (!isRecord(root)) continue;
    const children: ImportedBookmark[] = [];
    walk(root.children, 1, children);
    if (children.length > 0) items.push({ kind: 'folder', title: name, children });
  }
  if (counter.tooMany) return { ok: false, reason: 'too-many' };
  return { ok: true, items, count: counter.count };
}

type IniSection = Record<string, string>;
type FirefoxProfile = { path: string; relative: boolean };

/** As seções de um `.ini`, na ordem; o nome de cada uma fica em `#name`. */
function iniSections(ini: string): IniSection[] {
  const sections: IniSection[] = [];
  let current: IniSection | null = null;
  for (const raw of ini.split(/\r?\n/)) {
    const line = raw.trim();
    const header = /^\[(.+)\]$/.exec(line);
    if (header) {
      current = { '#name': header[1] ?? '' };
      sections.push(current);
      continue;
    }
    const pair = /^([^=]+)=(.*)$/.exec(line);
    if (current && pair) current[(pair[1] ?? '').trim()] = (pair[2] ?? '').trim();
  }
  return sections;
}

/** O perfil que a seção `[Install…]` aponta (Firefox 67+). */
function installedProfile(sections: readonly IniSection[]): FirefoxProfile | null {
  const install = sections.find(
    (section) => section['#name']?.startsWith('Install') && section.Default,
  );
  if (!install?.Default) return null;
  const profile = sections.find((section) => section.Path === install.Default);
  return { path: install.Default, relative: profile ? profile.IsRelative !== '0' : true };
}

/** O perfil marcado com `Default=1` ou, sem marca, o primeiro. */
function markedProfile(sections: readonly IniSection[]): FirefoxProfile | null {
  const profiles = sections.filter(
    (section) => section['#name']?.startsWith('Profile') && section.Path,
  );
  const chosen = profiles.find((section) => section.Default === '1') ?? profiles[0];
  if (!chosen?.Path) return null;
  return { path: chosen.Path, relative: chosen.IsRelative !== '0' };
}

/**
 * O perfil padrão no `profiles.ini` do Firefox: o da seção `[Install…]` (Firefox 67+) ou, sem
 * ela, o perfil marcado com `Default=1`. Devolve o caminho e se é relativo à pasta do ini.
 */
export function firefoxDefaultProfile(ini: string): FirefoxProfile | null {
  const sections = iniSections(ini);
  return installedProfile(sections) ?? markedProfile(sections);
}

/** Uma linha de `moz_bookmarks` com o endereço de `moz_places`. */
export type FirefoxBookmarkRow = {
  id: number;
  parent: number;
  /** 1 = favorito, 2 = pasta, 3 = separador. */
  type: number;
  title: string | null;
  guid: string;
  url: string | null;
};

/** Confere uma linha lida do banco do Firefox: o arquivo é de outro programa. */
export function isFirefoxBookmarkRow(row: unknown): row is FirefoxBookmarkRow {
  if (!isRecord(row)) return false;
  const { id, parent, type, title, guid, url } = row;
  const numbers = typeof id === 'number' && typeof parent === 'number' && typeof type === 'number';
  const texts = (title === null || typeof title === 'string') && typeof guid === 'string';
  return numbers && texts && (url === null || typeof url === 'string');
}

/** Raízes do Firefox, pelo guid fixo, com o nome que a pasta recebe no Glove. */
const FIREFOX_ROOTS = [
  ['toolbar_____', 'Barra de favoritos'],
  ['menu________', 'Menu de favoritos'],
  ['unfiled_____', 'Outros favoritos'],
  ['mobile______', 'Favoritos do celular'],
] as const;

/** Monta a árvore a partir das linhas, já em ordem de `parent` e `position`. */
export function firefoxBookmarkTree(rows: readonly FirefoxBookmarkRow[]): ParseResult {
  const childrenOf = new Map<number, FirefoxBookmarkRow[]>();
  for (const row of rows) {
    const siblings = childrenOf.get(row.parent) ?? [];
    siblings.push(row);
    childrenOf.set(row.parent, siblings);
  }
  const counter = new Counter();
  const visited = new Set<number>();
  const walk = (parent: number, depth: number, into: ImportedBookmark[]): void => {
    if (visited.has(parent)) return;
    visited.add(parent);
    for (const row of childrenOf.get(parent) ?? []) {
      if (row.type === 1 && row.url) {
        const href = bookmarkUrl(row.url);
        if (href && counter.add()) {
          into.push({ kind: 'bookmark', title: title(row.title, href), url: href });
        }
      } else if (row.type === 2) {
        if (depth >= MAX_DEPTH) {
          walk(row.id, depth, into);
        } else if (counter.add()) {
          const folder: ImportedBookmark[] = [];
          into.push({ kind: 'folder', title: title(row.title, 'Pasta'), children: folder });
          walk(row.id, depth + 1, folder);
        }
      }
    }
  };
  const items: ImportedBookmark[] = [];
  for (const [guid, name] of FIREFOX_ROOTS) {
    const root = rows.find((row) => row.guid === guid);
    if (!root) continue;
    const children: ImportedBookmark[] = [];
    walk(root.id, 1, children);
    if (children.length > 0) items.push({ kind: 'folder', title: name, children });
  }
  if (counter.tooMany) return { ok: false, reason: 'too-many' };
  return { ok: true, items, count: counter.count };
}
