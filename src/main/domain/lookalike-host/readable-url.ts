import { decodedLabelsOf, isDisguised, PUNYCODE_PREFIX, webHostOf } from './lookalike-host';

/**
 * Nome internacional legível na barra (FEAT-100, 2º incremento): `xn--mnchen-3ya.de` aparece
 * como `münchen.de`. Só quando cada rótulo é de um jeito que não engana; na dúvida, o endereço
 * fica em Punycode, como hoje. É o mesmo cuidado do Chrome: mostrar Unicode é o que deixa um
 * golpe de letras parecidas convincente.
 */

const ASCII_ONLY = /^[\p{ASCII}]*$/u;
const COMBINING_MARKS = /\p{M}/gu;
const LATIN_LETTER = /\p{Script=Latin}/u;
const ANY_LETTER = /\p{L}/u;
/** Letra, marca, número ou hífen: nada invisível, de controle ou de pontuação. */
const HOST_LABEL_CHARS = /^[\p{L}\p{M}\p{N}-]+$/u;

/** Letras latinas sem decomposição em ASCII que não imitam outra (`straße`, `ærø`). */
const DISTINCT_LATIN = /[ßæøœ]/gu;

/**
 * Alfabetos que um rótulo inteiro pode usar sozinho. Chinês e japonês se misturam por natureza.
 * Um alfabeto fora da lista fica em Punycode até alguém pedir.
 */
const SINGLE_SCRIPTS: readonly RegExp[] = [
  /^[\p{Script=Cyrillic}\p{M}\p{N}-]+$/u,
  /^[\p{Script=Greek}\p{M}\p{N}-]+$/u,
  /^[\p{Script=Arabic}\p{M}\p{N}-]+$/u,
  /^[\p{Script=Hebrew}\p{M}\p{N}-]+$/u,
  /^[\p{Script=Thai}\p{M}\p{N}-]+$/u,
  /^[\p{Script=Devanagari}\p{M}\p{N}-]+$/u,
  /^[\p{Script=Hangul}\p{M}\p{N}-]+$/u,
  /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー\p{M}\p{N}-]+$/u,
];

/** Latino com acento: tirando os acentos, sobra ASCII (`münchen`, `açaí`). */
function isAccentedLatin(label: string): boolean {
  const base = label.normalize('NFD').replace(COMBINING_MARKS, '').replace(DISTINCT_LATIN, '');
  return ASCII_ONLY.test(base);
}

/** Todo num só alfabeto não latino da lista, sem nenhuma letra latina no meio. */
function isSingleForeignScript(label: string): boolean {
  if (LATIN_LETTER.test(label) || !ANY_LETTER.test(label)) return false;
  return SINGLE_SCRIPTS.some((script) => script.test(label));
}

function isReadableLabel(label: string): boolean {
  if (ASCII_ONLY.test(label)) return true;
  if (!HOST_LABEL_CHARS.test(label)) return false;
  return isAccentedLatin(label) || isSingleForeignScript(label);
}

/** O domínio em Unicode, ou `null` se algum rótulo pode enganar ou o Punycode é inválido. */
export function readableHostOf(host: string): string | null {
  if (!host.includes(PUNYCODE_PREFIX)) return null;
  const labels = decodedLabelsOf(host);
  if (!labels || isDisguised(labels) || !labels.every(isReadableLabel)) return null;
  return labels.join('.');
}

/**
 * O endereço como a barra mostra: igual ao real, só com o domínio internacional legível em
 * Unicode. Caminho, busca e porta não mudam.
 */
export function readableUrlOf(url: string): string {
  if (!url.includes(PUNYCODE_PREFIX)) return url;
  const host = webHostOf(url);
  const readable = host ? readableHostOf(host) : null;
  if (!host || !readable) return url;
  const authorityStart = url.indexOf('//') + 2;
  const hostStart = url.indexOf(host, authorityStart);
  if (hostStart < 0) return url;
  return url.slice(0, hostStart) + readable + url.slice(hostStart + host.length);
}
