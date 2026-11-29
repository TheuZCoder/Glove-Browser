const DAY_MS = 24 * 60 * 60 * 1000;

/** Quantos sites uma faxina apaga de uma vez: a primeira, depois de meses, não pesa. */
export const MAX_SITES_PER_CLEANUP = 100;

/** O dia (contado desde 1970, em UTC) de um instante. Só o dia é guardado, nunca a hora. */
export function dayOf(time: number): number {
  return Math.floor(time / DAY_MS);
}

/** O mês de um instante, como `2026-11`, para contar as faxinas do mês. */
export function monthOf(time: number): string {
  return new Date(time).toISOString().slice(0, 7);
}

export type ForgottenSitesInput = {
  /** Dia da última visita (ou de quando o site apareceu pela primeira vez) de cada site. */
  lastVisits: ReadonlyMap<string, number>;
  today: number;
  afterDays: number;
  /** Sites que nunca saem: os mantidos ao sair, os dos favoritos e os das abas abertas. */
  keep: ReadonlySet<string>;
};

/** Os sites sem visita há mais de `afterDays` dias, os mais antigos primeiro. */
export function forgottenSites({ lastVisits, today, afterDays, keep }: ForgottenSitesInput) {
  return [...lastVisits]
    .filter(([site, day]) => today - day > afterDays && !keep.has(site))
    .sort(([siteA, dayA], [siteB, dayB]) => dayA - dayB || siteA.localeCompare(siteB))
    .slice(0, MAX_SITES_PER_CLEANUP)
    .map(([site]) => site);
}
