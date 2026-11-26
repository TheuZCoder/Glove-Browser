import type { ResourceProfile } from '../../../contracts/settings';

/**
 * Dieta de página (FEAT-059, RF-RES-10). Regras puras: quanto a página pode baixar antes de o
 * Glove parar o que é pesado e dispensável, e o que conta como dispensável.
 */

const MEGABYTE = 1024 * 1024;

/** Peso tolerado por página, por perfil; `null` desliga a dieta. Só o perfil Economia tem. */
export const DIET_BUDGET_BYTES: Record<ResourceProfile, number | null> = {
  economy: 3 * MEGABYTE,
  balanced: null,
  performance: null,
};

/**
 * O que para de baixar quando a página passa do peso: vídeo e áudio (os mais pesados, quase
 * sempre tocando sozinhos) e fontes da web (a página continua legível com as do sistema).
 * Imagens ficam: sem elas, o conteúdo some.
 */
const TRIMMED_RESOURCE_TYPES: ReadonlySet<string> = new Set(['media', 'font']);

export function isTrimmable(resourceType: string): boolean {
  return TRIMMED_RESOURCE_TYPES.has(resourceType);
}

/**
 * Bytes de uma resposta, pelo `Content-Length`. Sem ele (resposta em partes) conta zero: a
 * dieta erra para o lado de deixar passar. O que veio do cache não pesou na rede.
 */
export function responseBytes(
  headers: Record<string, readonly string[]> | undefined,
  fromCache: boolean,
): number {
  if (fromCache || !headers) return 0;
  const key = Object.keys(headers).find((name) => name.toLowerCase() === 'content-length');
  const value = Number.parseInt(key === undefined ? '' : (headers[key]?.[0] ?? ''), 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}
