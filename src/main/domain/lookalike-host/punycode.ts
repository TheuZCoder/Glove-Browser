/**
 * Decodificação Punycode (RFC 3492) de um rótulo de domínio, sem o prefixo `xn--`. Fica no
 * domínio, sem `node:url`, porque esta camada não depende do Node; os testes conferem contra os
 * exemplos da própria RFC e de domínios reais.
 */
const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;
const MAX_CODE_POINT = 0x10ffff;
const MAX_INDEX = 0x7fffffff;

function adapt(delta: number, points: number, first: boolean): number {
  let scaled = first ? Math.floor(delta / DAMP) : delta >> 1;
  scaled += Math.floor(scaled / points);
  let k = 0;
  while (scaled > ((BASE - T_MIN) * T_MAX) >> 1) {
    scaled = Math.floor(scaled / (BASE - T_MIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - T_MIN + 1) * scaled) / (scaled + SKEW));
}

/** Valor de um dígito Punycode (`a`–`z` = 0–25, `0`–`9` = 26–35); `BASE` se não for dígito. */
function digitOf(code: number): number {
  if (code >= 48 && code <= 57) return code - 22;
  if (code >= 65 && code <= 90) return code - 65;
  if (code >= 97 && code <= 122) return code - 97;
  return BASE;
}

function thresholdOf(k: number, bias: number): number {
  if (k <= bias) return T_MIN;
  if (k >= bias + T_MAX) return T_MAX;
  return k - bias;
}

/** Lê um inteiro de tamanho variável a partir de `start`; `null` se o texto acabar ou for inválido. */
function readDelta(
  input: string,
  start: number,
  bias: number,
): { delta: number; next: number } | null {
  let delta = 0;
  let weight = 1;
  let index = start;
  for (let k = BASE; ; k += BASE) {
    if (index >= input.length) return null;
    const digit = digitOf(input.charCodeAt(index));
    index += 1;
    if (digit >= BASE) return null;
    delta += digit * weight;
    if (delta > MAX_INDEX) return null;
    const threshold = thresholdOf(k, bias);
    if (digit < threshold) return { delta, next: index };
    weight *= BASE - threshold;
  }
}

/** O rótulo em Unicode, ou `null` se o texto não for Punycode válido. */
export function decodePunycode(input: string): string | null {
  const delimiter = input.lastIndexOf('-');
  const output: number[] = [];
  for (let j = 0; j < delimiter; j += 1) {
    const code = input.charCodeAt(j);
    if (code >= 0x80) return null;
    output.push(code);
  }
  let codePoint = INITIAL_N;
  let bias = INITIAL_BIAS;
  let position = 0;
  for (let index = delimiter >= 0 ? delimiter + 1 : 0; index < input.length;) {
    const read = readDelta(input, index, bias);
    if (!read) return null;
    index = read.next;
    const previous = position;
    position += read.delta;
    const length = output.length + 1;
    bias = adapt(position - previous, length, previous === 0);
    codePoint += Math.floor(position / length);
    position %= length;
    if (codePoint > MAX_CODE_POINT) return null;
    output.splice(position, 0, codePoint);
    position += 1;
  }
  return String.fromCodePoint(...output);
}
