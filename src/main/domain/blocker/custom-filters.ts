import { MAX_LIST_URL_LENGTH } from '../../../contracts/custom-filters';

/** Maior lista personalizada aceita; a EasyList inteira tem ~2 MB. */
export const MAX_CUSTOM_LIST_BYTES = 5_000_000;
/** As listas personalizadas são baixadas de novo depois deste tempo, como as embutidas. */
export const CUSTOM_LIST_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Linhas de regra de um texto no formato ABP/uBO, sem linhas vazias, comentários (`!`, `# `) e
 * cabeçalhos (`[Adblock Plus 2.0]`). `##` é regra cosmética, não comentário.
 */
export function ruleLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line !== '' && !line.startsWith('!') && !/^#(\s|$)/.test(line) && !/^\[.*\]$/.test(line),
    );
}

/** Só listas por HTTPS: uma lista baixada em HTTP poderia ser trocada no caminho. */
export function isCustomListUrl(address: string): boolean {
  if (address.length > MAX_LIST_URL_LENGTH) return false;
  try {
    const url = new URL(address);
    return (
      url.protocol === 'https:' && url.hostname !== '' && url.username === '' && url.password === ''
    );
  } catch {
    return false;
  }
}

/** O que entra e o que sai do motor para passar de `before` a `after`, sem repetir regras. */
export function diffRules(
  before: readonly string[],
  after: readonly string[],
): { added: string[]; removed: string[] } {
  const old = new Set(before);
  const next = new Set(after);
  return {
    added: [...next].filter((rule) => !old.has(rule)),
    removed: [...old].filter((rule) => !next.has(rule)),
  };
}
