/**
 * Atalhos de busca da barra (FEAT-117): `w gato` busca "gato" na Wikipédia. A palavra é o
 * atalho; o endereço tem `%s` onde entra o termo. Os do Glove vêm prontos; o usuário cria os
 * dele, que valem por cima dos prontos com a mesma palavra.
 */
export type SearchShortcut = {
  keyword: string;
  name: string;
  /** Endereço http(s) com `%s` no lugar do termo. */
  url: string;
};

/** Os atalhos que vêm com o Glove. Sites que não pedem conta nem rastreiam a busca na URL. */
export const BUILT_IN_SEARCH_SHORTCUTS: readonly SearchShortcut[] = [
  { keyword: 'w', name: 'Wikipédia', url: 'https://pt.wikipedia.org/w/index.php?search=%s' },
  { keyword: 'yt', name: 'YouTube', url: 'https://www.youtube.com/results?search_query=%s' },
  { keyword: 'm', name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/search?query=%s' },
  { keyword: 'gh', name: 'GitHub', url: 'https://github.com/search?q=%s' },
];

/** Atalhos do usuário, no máximo. */
export const MAX_SEARCH_SHORTCUTS = 30;
/** A palavra do atalho: letras minúsculas sem acento e números, até 12. */
export const SEARCH_SHORTCUT_KEYWORD = /^[a-z0-9]{1,12}$/;
export const MAX_SEARCH_SHORTCUT_NAME = 40;
export const MAX_SEARCH_SHORTCUT_URL = 500;
