/**
 * Escudo de formulário (FEAT-055, RF-PRV-17). Regras puras: o que foi digitado vira "agulhas"
 * (o texto e as formas comuns de disfarçá-lo), e um pedido a outro site que leva alguma delas
 * antes de o usuário enviar o formulário é vazamento.
 */

/** Menor valor que vira agulha: abaixo disso, o texto aparece por acaso em qualquer pedido. */
export const MIN_SECRET_LENGTH = 5;

/** Campos guardados por página; o resto é ignorado. */
export const MAX_SECRETS = 8;

/** Quanto do corpo de um pedido é examinado. */
export const MAX_INSPECTED_BODY = 64 * 1024;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type HashAlgorithm = 'md5' | 'sha1' | 'sha256';

/** Hash em hexadecimal; quem chama passa o do Node. */
export type Hasher = (algorithm: HashAlgorithm, text: string) => string;

/**
 * Agulhas de um valor. `exact` diferencia maiúsculas (base64); `folded` é procurado num texto
 * já em minúsculas.
 */
export type Needles = { exact: string[]; folded: string[] };

export type TypedField = { kind: 'password' | 'text'; value: string };

/** O valor vale a pena guardar: senha, ou e-mail completo em qualquer campo. */
export function isSecret({ kind, value }: TypedField): boolean {
  const trimmed = value.trim();
  if (trimmed.length < MIN_SECRET_LENGTH) return false;
  return kind === 'password' || EMAIL.test(trimmed);
}

function base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes)).replace(/=+$/, '');
}

/** O texto, codificado para URL, em base64 e nos hashes que os pixels usam ("advanced matching"). */
export function needlesOf(value: string, hash: Hasher): Needles {
  const raw = value.trim();
  const normalized = raw.toLowerCase();
  const folded = new Set([
    normalized,
    encodeURIComponent(normalized),
    hash('md5', normalized),
    hash('sha1', normalized),
    hash('sha256', normalized),
  ]);
  if (raw !== normalized) {
    for (const algorithm of ['md5', 'sha1', 'sha256'] as const) folded.add(hash(algorithm, raw));
  }
  return { exact: [...new Set([base64(raw), base64(normalized)])], folded: [...folded] };
}

/** O texto do pedido (endereço e corpo) leva alguma das agulhas. */
export function carriesSecret(haystack: string, needles: readonly Needles[]): boolean {
  if (needles.length === 0) return false;
  let lower: string | null = null;
  for (const { exact, folded } of needles) {
    if (exact.some((needle) => haystack.includes(needle))) return true;
    lower ??= decodeSafely(haystack).toLowerCase();
    const text = lower;
    if (folded.some((needle) => text.includes(needle))) return true;
  }
  return false;
}

/** `+` e `%40` voltam a ser espaço e `@`; um `%` solto não derruba a busca. */
function decodeSafely(text: string): string {
  const spaced = text.replace(/\+/g, ' ');
  try {
    return `${spaced}\n${decodeURIComponent(spaced)}`;
  } catch {
    return spaced;
  }
}
