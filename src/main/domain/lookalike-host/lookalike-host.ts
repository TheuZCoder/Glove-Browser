import type { LookalikeHost } from '../../../contracts/browser-state';
import { decodePunycode } from './punycode';

/**
 * Endereço disfarçado (FEAT-100, RF-PRV-26): um domínio com letras de outro alfabeto que se
 * parecem com as latinas (`аррӏе.com`, em cirílico, no lugar de `apple.com`). O Chromium guarda o
 * endereço em Punycode (`xn--80ak6aa92e.com`); esta regra decodifica e decide se é disfarce, no
 * espírito da política de nomes internacionais do Chrome, só com as duas regras que pegam o golpe
 * clássico.
 */

type Script = 'latin' | 'cyrillic' | 'greek' | 'other';

export const PUNYCODE_PREFIX = 'xn--';

/**
 * Letras cirílicas e gregas que, em minúscula, não se distinguem de uma latina na barra de
 * endereço. Só as que enganam de verdade: `п` ou `λ` não passam por letra latina nenhuma.
 */
const LATIN_TWIN: ReadonlyMap<string, string> = new Map([
  // Cirílico.
  ['а', 'a'],
  ['с', 'c'],
  ['ԁ', 'd'],
  ['е', 'e'],
  ['һ', 'h'],
  ['і', 'i'],
  ['ј', 'j'],
  ['ӏ', 'l'],
  ['о', 'o'],
  ['р', 'p'],
  ['ԛ', 'q'],
  ['ѕ', 's'],
  ['ս', 'u'],
  ['ѵ', 'v'],
  ['ԝ', 'w'],
  ['х', 'x'],
  ['у', 'y'],
  ['ү', 'y'],
  // Grego.
  ['α', 'a'],
  ['ϲ', 'c'],
  ['ι', 'i'],
  ['κ', 'k'],
  ['ν', 'v'],
  ['ο', 'o'],
  ['ρ', 'p'],
  ['υ', 'u'],
  ['χ', 'x'],
]);

const LATIN = /\p{Script=Latin}/u;
const CYRILLIC = /\p{Script=Cyrillic}/u;
const GREEK = /\p{Script=Greek}/u;
const LETTER = /\p{L}/u;

function scriptOf(char: string): Script | null {
  if (!LETTER.test(char)) return null;
  if (LATIN.test(char)) return 'latin';
  if (CYRILLIC.test(char)) return 'cyrillic';
  if (GREEK.test(char)) return 'greek';
  return 'other';
}

/** Os alfabetos das letras do rótulo; números e hífen não contam. */
function scriptsOf(label: string): Set<Script> {
  const scripts = new Set<Script>();
  for (const char of label) {
    const script = scriptOf(char);
    if (script) scripts.add(script);
  }
  return scripts;
}

/** Mistura latino com cirílico ou grego, ou cirílico com grego, no mesmo rótulo. */
function mixesLookalikeScripts(scripts: Set<Script>): boolean {
  const lookalikes = ['latin', 'cyrillic', 'greek'].filter((script) =>
    scripts.has(script as Script),
  );
  return lookalikes.length > 1;
}

/** Rótulo todo em cirílico ou grego, feito só de letras que passam por latinas. */
function isWholeScriptTwin(label: string, scripts: Set<Script>): boolean {
  if (scripts.size !== 1 || scripts.has('latin') || scripts.has('other')) return false;
  for (const char of label) {
    if (scriptOf(char) && !LATIN_TWIN.has(char)) return false;
  }
  return true;
}

const NON_ASCII = /[^\p{ASCII}]/u;

function isAscii(text: string): boolean {
  return !NON_ASCII.test(text);
}

/** Cada letra trocada pela latina que ela imita; `null` se sobrar algo fora do ASCII. */
function latinSkeletonOf(host: string): string | null {
  const skeleton = host.replace(/./gu, (char) => LATIN_TWIN.get(char) ?? char);
  return isAscii(skeleton) ? skeleton : null;
}

/** Os rótulos em Unicode; `null` se algum Punycode for inválido (o Chromium não chegaria aqui). */
export function decodedLabelsOf(host: string): string[] | null {
  const labels: string[] = [];
  for (const label of host.split('.')) {
    if (!label.startsWith(PUNYCODE_PREFIX)) {
      labels.push(label);
      continue;
    }
    const decoded = decodePunycode(label.slice(PUNYCODE_PREFIX.length));
    if (decoded === null) return null;
    labels.push(decoded.toLowerCase());
  }
  return labels;
}

/**
 * Um rótulo disfarça quando mistura alfabetos que se confundem ou, num domínio de topo latino
 * (`.com`, `.br`), é todo feito de letras gêmeas das latinas. Num topo do mesmo alfabeto
 * (`.рф`), o rótulo todo cirílico é um nome legítimo.
 */
export function isDisguised(labels: readonly string[]): boolean {
  const topLevelIsAscii = isAscii(labels.at(-1) ?? '');
  return labels.some((label) => {
    const scripts = scriptsOf(label);
    if (mixesLookalikeScripts(scripts)) return true;
    return topLevelIsAscii && isWholeScriptTwin(label, scripts);
  });
}

/** O domínio de um endereço HTTP ou HTTPS; `null` nos outros. */
export function webHostOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.hostname;
  } catch {
    return null;
  }
}

/** O disfarce do endereço, ou `null` se o domínio não tem letras de outro alfabeto que enganem. */
export function lookalikeHostOf(url: string): LookalikeHost | null {
  if (!url.includes(PUNYCODE_PREFIX) && isAscii(url)) return null;
  const host = webHostOf(url);
  if (!host?.includes(PUNYCODE_PREFIX)) return null;
  const labels = decodedLabelsOf(host);
  if (!labels || !isDisguised(labels)) return null;
  const shown = labels.join('.');
  return { shown, looksLike: latinSkeletonOf(shown) };
}
