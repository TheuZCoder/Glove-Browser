/**
 * Fuzz sem dependência nova (Fase 7, item 5). Gera entradas a partir de uma semente fixa, então
 * uma falha se repete igual. Para rodar mais vezes ou com outra semente:
 * `GLOVE_FUZZ_RUNS=100000 GLOVE_FUZZ_SEED=7 npx vitest run fuzz`.
 */

export type Random = {
  /** Número em [0, 1). */
  next(): number;
  /** Inteiro em [0, max). */
  int(max: number): number;
  pick<T>(items: readonly T[]): T;
  chance(probability: number): boolean;
};

/** mulberry32: pequeno, rápido e bom o bastante para gerar entradas. */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number) => Math.floor(next() * max);
  return {
    next,
    int,
    pick: (items) => items[int(items.length)] as (typeof items)[number],
    chance: (probability) => next() < probability,
  };
}

const envNumber = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

export const FUZZ_SEED = envNumber('GLOVE_FUZZ_SEED', 20261126);
export const FUZZ_RUNS = envNumber('GLOVE_FUZZ_RUNS', 2000);

/**
 * Roda `property` `runs` vezes, cada uma com a sua semente. Se uma falhar, o erro diz a semente
 * e a entrada, para repetir o caso num teste comum.
 */
export function fuzz(runs: number, property: (random: Random) => unknown): void {
  for (let run = 0; run < runs; run += 1) {
    const seed = FUZZ_SEED + run;
    const random = seededRandom(seed);
    try {
      property(random);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`fuzz falhou com a semente ${seed} (rodada ${run}): ${message}`, {
        cause: error,
      });
    }
  }
}

/** O mesmo, para propriedades assíncronas. */
export async function fuzzAsync(
  runs: number,
  property: (random: Random) => Promise<unknown>,
): Promise<void> {
  for (let run = 0; run < runs; run += 1) {
    const seed = FUZZ_SEED + run;
    try {
      await property(seededRandom(seed));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`fuzz falhou com a semente ${seed} (rodada ${run}): ${message}`, {
        cause: error,
      });
    }
  }
}

/** Pedaços que costumam quebrar parsers de endereço. */
const ADDRESS_TOKENS = [
  'http://',
  'https://',
  'HTTPS://',
  'javascript:',
  'JaVaScRiPt:',
  'file:///',
  'data:text/html,',
  'blob:',
  'about:blank',
  'chrome://',
  'glove://ui/',
  'ftp://',
  'view-source:',
  'intent://',
  'mailto:',
  'localhost',
  'localhost:',
  '127.0.0.1',
  '[::1]',
  '0x7f.1',
  '999.999.999.999',
  'exemplo.com',
  'www.',
  'xn--',
  'bücher.de',
  '.test',
  ':',
  '//',
  '/',
  '\\',
  '?',
  '#',
  '@',
  '%',
  '%00',
  '%2e%2e',
  '..',
  '.',
  ':80',
  ':65536',
  ':-1',
  ':0',
  '&',
  '=',
  'utm_source=x',
  'fbclid=1',
  ' ',
  '\t',
  '\n',
  '\r\n',
  ' ',
  '​',
  '‮',
  ' ',
  '﻿',
  '\u0000',
  '😀',
  '\ud800',
  'a',
  'Z',
  '0',
  '9',
  '-',
  '_',
  '~',
  '"',
  "'",
  '<',
  '>',
  '`',
  '{',
  '}',
  '|',
  '^',
  '[',
  ']',
  '*',
  '+',
  '!',
  '$',
  '(',
  ')',
  ',',
  ';',
];

/** Texto parecido com o que alguém digita (ou cola) na barra de endereço, com bordas. */
export function addressLike(random: Random): string {
  if (random.chance(0.02)) return 'a'.repeat(random.int(5000));
  const parts: string[] = [];
  const length = 1 + random.int(12);
  for (let index = 0; index < length; index += 1) {
    parts.push(
      random.chance(0.85) ? random.pick(ADDRESS_TOKENS) : String.fromCharCode(random.int(0x10000)),
    );
  }
  return parts.join('');
}

const NASTY_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'then', ''];
const NASTY_NUMBERS = [
  0,
  -0,
  1,
  -1,
  0.5,
  1e21,
  -1e21,
  Number.MAX_SAFE_INTEGER,
  Number.MAX_SAFE_INTEGER + 2,
  Number.MIN_VALUE,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  65535,
  65536,
  2 ** 31,
  -(2 ** 31),
  100,
  101,
];

/**
 * Qualquer valor que pode chegar pelo IPC (o Electron copia com structured clone) ou de um JSON
 * no disco: primitivos, listas, objetos com chaves perigosas, datas, mapas, BigInt…
 * `keys` mistura nomes reais dos campos, para o fuzz passar da primeira checagem às vezes.
 */
export function anyValue(random: Random, keys: readonly string[] = [], depth = 3): unknown {
  const kind = random.int(depth > 0 ? 14 : 9);
  switch (kind) {
    case 0:
      return undefined;
    case 1:
      return null;
    case 2:
      return random.chance(0.5);
    case 3:
      return random.pick(NASTY_NUMBERS);
    case 4:
      return random.next() * 10 ** random.int(12) * (random.chance(0.5) ? 1 : -1);
    case 5:
    case 6:
      return addressLike(random);
    case 7:
      return random.chance(0.5) ? BigInt(random.int(1000)) : new Date(random.int(2 ** 40));
    case 8:
      return random.pick(keys.length > 0 ? keys : NASTY_KEYS);
    case 9:
    case 10: {
      const list: unknown[] = [];
      const length = random.chance(0.05) ? 200 + random.int(200) : random.int(5);
      for (let index = 0; index < length; index += 1) list.push(anyValue(random, keys, depth - 1));
      return list;
    }
    case 11:
      return random.chance(0.5)
        ? new Map([[anyValue(random, keys, 0), anyValue(random, keys, 0)]])
        : new Uint8Array(random.int(8));
    default: {
      // Objeto como o JSON.parse cria: `__proto__` vira chave própria, sem trocar o protótipo.
      const entries: [string, unknown][] = [];
      const size = random.int(6);
      for (let index = 0; index < size; index += 1) {
        const key =
          random.chance(0.7) && keys.length > 0 ? random.pick(keys) : random.pick(NASTY_KEYS);
        entries.push([key, anyValue(random, keys, depth - 1)]);
      }
      return Object.fromEntries(entries);
    }
  }
}

/**
 * Uma cópia de `value` com alguns estragos: um campo trocado por qualquer valor, apagado, ou uma
 * chave perigosa a mais. Serve para partir de um arquivo válido e chegar perto das bordas.
 */
export function mutate(random: Random, value: unknown, keys: readonly string[] = []): unknown {
  if (random.chance(0.1)) return anyValue(random, keys, 2);
  if (Array.isArray(value)) {
    const list = (value as unknown[]).map((item) =>
      random.chance(0.3) ? mutate(random, item, keys) : item,
    );
    if (random.chance(0.2)) list.push(anyValue(random, keys, 1));
    if (random.chance(0.1)) list.splice(random.int(list.length + 1), 1);
    return list;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const entries = Object.entries(value).flatMap(([key, item]): [string, unknown][] => {
      if (random.chance(0.08)) return [];
      return [[key, random.chance(0.3) ? mutate(random, item, keys) : item]];
    });
    if (random.chance(0.15)) entries.push([random.pick(NASTY_KEYS), anyValue(random, keys, 1)]);
    return Object.fromEntries(entries);
  }
  return random.chance(0.5) ? anyValue(random, keys, 0) : value;
}
