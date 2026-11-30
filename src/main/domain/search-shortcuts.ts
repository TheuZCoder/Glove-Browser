import { isRecord } from '../../contracts/guards';
import {
  BUILT_IN_SEARCH_SHORTCUTS,
  MAX_SEARCH_SHORTCUT_NAME,
  MAX_SEARCH_SHORTCUT_URL,
  MAX_SEARCH_SHORTCUTS,
  SEARCH_SHORTCUT_KEYWORD,
  type SearchShortcut,
} from '../../contracts/search-shortcuts';

/** Um atalho da barra que casou com o texto digitado. */
export type ShortcutSearch = { shortcut: SearchShortcut; term: string; url: string };

function isShortcutUrl(url: string): boolean {
  if (url.length > MAX_SEARCH_SHORTCUT_URL || !url.includes('%s')) return false;
  try {
    const { protocol, hostname } = new URL(url.replace('%s', 'x'));
    return (protocol === 'https:' || protocol === 'http:') && hostname !== '';
  } catch {
    return false;
  }
}

/** Um atalho que veio de fora (arquivo, UI); `null` se não serve. Normaliza palavra e nome. */
export function searchShortcutOf(value: unknown): SearchShortcut | null {
  if (!isRecord(value)) return null;
  const { keyword, name, url } = value;
  if (typeof keyword !== 'string' || typeof name !== 'string' || typeof url !== 'string') {
    return null;
  }
  const word = keyword.trim().toLowerCase();
  const label = name.trim();
  if (!SEARCH_SHORTCUT_KEYWORD.test(word) || !label || label.length > MAX_SEARCH_SHORTCUT_NAME) {
    return null;
  }
  return isShortcutUrl(url.trim()) ? { keyword: word, name: label, url: url.trim() } : null;
}

/** Lê a lista salva: descarta o que não serve e repete palavra só uma vez (fica a primeira). */
export function normalizeSearchShortcuts(raw: unknown): SearchShortcut[] {
  if (!Array.isArray(raw)) return [];
  const result: SearchShortcut[] = [];
  for (const item of raw) {
    const shortcut = searchShortcutOf(item);
    if (shortcut && !result.some(({ keyword }) => keyword === shortcut.keyword)) {
      result.push(shortcut);
    }
    if (result.length >= MAX_SEARCH_SHORTCUTS) break;
  }
  return result;
}

/**
 * O texto da barra é "palavra termo" de um atalho? Os do usuário valem antes dos do Glove. Só
 * com espaço e termo depois: `w` sozinho continua sendo o que era (busca comum).
 */
export function shortcutSearch(
  text: string,
  custom: readonly SearchShortcut[] = [],
): ShortcutSearch | null {
  const match = /^(\S+)\s+(\S.*)$/s.exec(text.trim());
  if (!match) return null;
  const keyword = match[1]?.toLowerCase() ?? '';
  const term = match[2] ?? '';
  const shortcut =
    custom.find((item) => item.keyword === keyword) ??
    BUILT_IN_SEARCH_SHORTCUTS.find((item) => item.keyword === keyword);
  if (!shortcut) return null;
  return { shortcut, term, url: shortcut.url.replace('%s', encodeURIComponent(term)) };
}
