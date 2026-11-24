/** Palavras demais só deixam a busca lenta; as que passarem disto são ignoradas. */
const MAX_SEARCH_TERMS = 8;

/** `%` e `_` do texto buscado valem como letras, não como curingas do LIKE. */
function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/**
 * Condição SQL em que cada palavra precisa aparecer no endereço ou no título. Usada pelo
 * histórico e pelos favoritos: as duas tabelas têm `url` e `title`.
 */
export function matchAll(text: string): { where: string; parameters: string[] } {
  const terms = text.trim().split(/\s+/).filter(Boolean).slice(0, MAX_SEARCH_TERMS);
  const where = terms
    .map(() => "(url LIKE ? ESCAPE '\\' OR title LIKE ? ESCAPE '\\')")
    .join(' AND ');
  const parameters = terms.flatMap((term) => {
    const pattern = likePattern(term);
    return [pattern, pattern];
  });
  return { where, parameters };
}
