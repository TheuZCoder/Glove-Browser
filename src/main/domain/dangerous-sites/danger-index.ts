/**
 * Sites de golpe e de malware (FEAT-119), das listas do URLhaus e de phishing no formato do
 * uBlock. No motor do bloqueador elas custariam ~13 MB de memória; aqui cada endereço vira um
 * número de 53 bits, e a lista inteira é um vetor ordenado de ~1,2 MB, consultado só quando uma
 * página (ou um frame) vai abrir.
 */

/** Cabeçalho do arquivo salvo: recusa um arquivo de outro formato. */
const MAGIC = 'GLVDNG01';
const HEADER_BYTES = 8;
/** Uma página com caminho muito longo não precisa de mais prefixos que isto para ser achada. */
const MAX_PATH_PREFIXES = 12;
/** Subdomínios conferidos além do domínio da lista (`a.b.golpe.com` → `golpe.com`). */
const MAX_HOST_LABELS = 8;

/** Hash de 53 bits (cyrb53, domínio público): rápido e sem colisão prática nesta escala. */
export function hash53(text: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * A chave de uma linha da lista: `h:` + domínio para `golpe.com` ou `||golpe.com^`, e `u:` +
 * domínio e caminho para `||1.2.3.4/bins/x86^$all`. Comentário, linha vazia e regra que não é de
 * endereço (cosmética, exceção) não contam.
 */
export function entryKey(line: string): string | null {
  const text = line.trim();
  if (!isAddressRule(text)) return null;
  let rule = text.startsWith('||') ? text.slice(2) : text;
  const options = rule.indexOf('$');
  if (options !== -1) rule = rule.slice(0, options);
  if (rule.endsWith('^')) rule = rule.slice(0, -1);
  rule = rule.toLowerCase();
  if (rule === '' || /[\s*|^]/.test(rule)) return null;
  return rule.includes('/') ? `u:${rule}` : `h:${rule}`;
}

/** Linha que pode ser um endereço: não é vazia, comentário, exceção nem regra cosmética. */
function isAddressRule(text: string): boolean {
  if (text === '' || text.startsWith('!') || text.startsWith('@@')) return false;
  return !text.startsWith('#') && !text.includes('##') && !text.includes('#@#');
}

/** O domínio e os domínios de cima dele, até o de dois rótulos (`a.b.c` → `a.b.c`, `b.c`). */
function hostSuffixes(host: string): string[] {
  if (/^[\d.]+$/.test(host) || host.startsWith('[')) return [host];
  const labels = host.split('.');
  const suffixes: string[] = [];
  for (let start = 0; start <= labels.length - 2 && suffixes.length < MAX_HOST_LABELS; start++) {
    suffixes.push(labels.slice(start).join('.'));
  }
  return suffixes.length > 0 ? suffixes : [host];
}

/** `/a/b/c.zip` → `/a`, `/a/b`, `/a/b/c.zip`: o `^` da lista casa com o fim ou com uma `/`. */
function pathPrefixes(pathname: string): string[] {
  const prefixes: string[] = [];
  for (
    let slash = pathname.indexOf('/', 1);
    slash !== -1;
    slash = pathname.indexOf('/', slash + 1)
  ) {
    prefixes.push(pathname.slice(0, slash));
    if (prefixes.length >= MAX_PATH_PREFIXES) break;
  }
  if (pathname.length > 1) prefixes.push(pathname.replace(/\/$/, ''));
  return prefixes;
}

/** As chaves que um endereço pode ter na lista; vazio para o que não é http(s). */
export function candidateKeys(url: string): string[] {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return [];
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return [];
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (host === '') return [];
  const pathname = parsed.pathname.toLowerCase();
  const search = parsed.search.toLowerCase();
  const keys: string[] = [];
  for (const suffix of hostSuffixes(host)) {
    keys.push(`h:${suffix}`);
    for (const prefix of pathPrefixes(pathname)) keys.push(`u:${suffix}${prefix}`);
    if (search !== '') keys.push(`u:${suffix}${pathname}${search}`);
  }
  return keys;
}

/** Os números das listas, ordenados e sem repetição. */
export function buildDangerKeys(lists: readonly string[]): Float64Array {
  const values: number[] = [];
  for (const list of lists) {
    for (const line of list.split('\n')) {
      const key = entryKey(line);
      if (key !== null) values.push(hash53(key));
    }
  }
  values.sort((a, b) => a - b);
  const unique = values.filter((value, index) => index === 0 || value !== values[index - 1]);
  return Float64Array.from(unique);
}

// Sem recursos só do TypeScript (como parâmetro-propriedade): o `filters:build` importa este
// arquivo direto no Node, que só apaga os tipos.
export class DangerIndex {
  private readonly keys: Float64Array;

  private constructor(keys: Float64Array) {
    this.keys = keys;
  }

  static fromLists(lists: readonly string[]): DangerIndex {
    return new DangerIndex(buildDangerKeys(lists));
  }

  /** Lê o arquivo salvo; lança se ele não for deste formato. */
  static fromBytes(bytes: Uint8Array): DangerIndex {
    const magic = new TextDecoder().decode(bytes.subarray(0, HEADER_BYTES));
    const body = bytes.byteLength - HEADER_BYTES;
    if (magic !== MAGIC || body < 0 || body % Float64Array.BYTES_PER_ELEMENT !== 0) {
      throw new Error('Arquivo de sites perigosos inválido.');
    }
    // Cópia alinhada: o `Buffer` lido do disco pode começar em qualquer byte.
    const keys = new Float64Array(body / Float64Array.BYTES_PER_ELEMENT);
    new Uint8Array(keys.buffer).set(bytes.subarray(HEADER_BYTES));
    return new DangerIndex(keys);
  }

  toBytes(): Uint8Array {
    const bytes = new Uint8Array(HEADER_BYTES + this.keys.byteLength);
    bytes.set(new TextEncoder().encode(MAGIC));
    bytes.set(
      new Uint8Array(this.keys.buffer, this.keys.byteOffset, this.keys.byteLength),
      HEADER_BYTES,
    );
    return bytes;
  }

  get size(): number {
    return this.keys.length;
  }

  matches(url: string): boolean {
    return candidateKeys(url).some((key) => this.has(hash53(key)));
  }

  private has(value: number): boolean {
    let low = 0;
    let high = this.keys.length - 1;
    while (low <= high) {
      const middle = (low + high) >>> 1;
      const current = this.keys[middle] ?? 0;
      if (current === value) return true;
      if (current < value) low = middle + 1;
      else high = middle - 1;
    }
    return false;
  }
}
