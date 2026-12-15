import { parse } from 'tldts-experimental';
import { MAX_ADDRESS_LENGTH } from '../../../contracts/limits';
import { isSafeWebUrl, looksLikeAddress, resolveNavigation, searchFor } from '../navigation';

/**
 * Endereço escrito como texto, sem link, na seleção (FEAT-164): `exemplo.com/preços` num e-mail,
 * num chat ou num trecho de código. O menu do botão direito oferece abri-lo em nova aba.
 */

/** Aspas e abre-parênteses que só cercam o endereço no texto; nenhum endereço começa com eles. */
const LEADING_WRAPPERS = /^[("'[<{“‘«]+/u;
/** Aspas e pontuação de frase depois do endereço: "veja exemplo.com." */
const TRAILING_PUNCTUATION = /["'”’».,;:!?]$/u;
const CLOSER_TO_OPENER: Readonly<Record<string, string>> = {
  ')': '(',
  ']': '[',
  '>': '<',
  '}': '{',
};

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/**
 * Tira do fim a pontuação de frase e o fecha-parêntese que não tem par dentro do endereço: o de
 * `(veja exemplo.com)` sai, o de `pt.wikipedia.org/wiki/Java_(linguagem)` fica.
 */
function trimTrailing(text: string): string {
  let trimmed = text;
  for (;;) {
    const last = trimmed.slice(-1);
    const opener = CLOSER_TO_OPENER[last];
    const unbalanced = opener !== undefined && count(trimmed, opener) < count(trimmed, last);
    if (!TRAILING_PUNCTUATION.test(trimmed) && !unbalanced) return trimmed;
    trimmed = trimmed.slice(0, -1);
  }
}

/** A seleção sem o que a cerca na frase, ou `null` se não é uma palavra só. */
export function addressCandidate(selection: string): string | null {
  const text = selection.trim();
  if (text === '' || text.length > MAX_ADDRESS_LENGTH || /\s/u.test(text)) return null;
  const candidate = trimTrailing(text.replace(LEADING_WRAPPERS, ''));
  return candidate === '' ? null : candidate;
}

/**
 * Sem `https://`, só um sufixo público de verdade (`.com`, `.com.br`) conta: `package.json` e
 * `index.js` são nomes de arquivo, não sites. `localhost` e IP também contam.
 */
function hasKnownSuffix(url: string): boolean {
  const parsed = parse(url);
  return parsed.isIp === true || parsed.hostname === 'localhost' || parsed.isIcann === true;
}

const HAS_SCHEME = /^https?:\/\//i;

/**
 * O endereço http(s) que a seleção escreve, pronto para abrir, ou `null` quando ela é texto comum.
 * Usa a mesma regra da barra de endereço (`looksLikeAddress`), então nunca sai `javascript:` nem
 * `file:`.
 */
export function selectionAddress(selection: string): string | null {
  const candidate = addressCandidate(selection);
  if (candidate === null || !looksLikeAddress(candidate)) return null;
  const url = resolveNavigation(candidate);
  if (!isSafeWebUrl(url) || url === searchFor(candidate)) return null;
  return HAS_SCHEME.test(candidate) || hasKnownSuffix(url) ? url : null;
}
