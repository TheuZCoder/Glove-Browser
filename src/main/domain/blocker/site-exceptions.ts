import { isSite, siteOf } from './site';

/** Limite de sites liberados guardados; evita que um arquivo adulterado cresça sem fim. */
export const MAX_PROTECTION_EXCEPTIONS = 10_000;

/** Sites onde a proteção está desligada (FEAT-002), sem repetição e em ordem alfabética. */
export type SiteExceptions = readonly string[];

/** Descarta entradas inválidas e repetidas. */
export function normalizeExceptions(entries: readonly unknown[]): SiteExceptions {
  const sites = entries.filter(
    (entry): entry is string => typeof entry === 'string' && isSite(entry),
  );
  return [...new Set(sites)].sort().slice(0, MAX_PROTECTION_EXCEPTIONS);
}

export function toggleException(exceptions: SiteExceptions, site: string): SiteExceptions {
  return exceptions.includes(site)
    ? exceptions.filter((entry) => entry !== site)
    : normalizeExceptions([...exceptions, site]);
}

/** A exceção vale para a página inteira: recebe a URL do documento principal, não do recurso. */
export function isExempt(exceptions: ReadonlySet<string>, documentUrl: string): boolean {
  if (exceptions.size === 0) return false;
  const site = siteOf(documentUrl);
  return site !== null && exceptions.has(site);
}

/**
 * Ajustes temporários das janelas privadas (FEAT-004): `true` libera o site, `false` religa a
 * proteção num site liberado na janela normal. Nunca vão para o disco.
 */
export type PrivateOverrides = ReadonlyMap<string, boolean>;

/** Sites liberados como uma janela privada os vê: os salvos, corrigidos pelos ajustes dela. */
export function privateExceptions(
  saved: SiteExceptions,
  overrides: PrivateOverrides,
): SiteExceptions {
  const kept = saved.filter((site) => overrides.get(site) !== false);
  const added = [...overrides].filter(([, exempt]) => exempt).map(([site]) => site);
  return normalizeExceptions([...kept, ...added]);
}

/** Inverte a proteção de um site só para as janelas privadas. */
export function togglePrivateOverride(
  saved: SiteExceptions,
  overrides: PrivateOverrides,
  site: string,
): PrivateOverrides {
  const exemptNow = privateExceptions(saved, overrides).includes(site);
  const next = new Map(overrides);
  // Voltar ao que está salvo dispensa o ajuste.
  if (saved.includes(site) === !exemptNow) next.delete(site);
  else next.set(site, !exemptNow);
  return next;
}
