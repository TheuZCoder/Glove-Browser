/**
 * Faxina de sites esquecidos (FEAT-108): os dados de um site que o usuário não visita há
 * `days` dias são apagados sozinhos. `null` desliga.
 */
export const FORGET_SITES_CHOICES = [7, 30, 90] as const;

export type ForgetSitesAfter = (typeof FORGET_SITES_CHOICES)[number] | null;

export const DEFAULT_FORGET_SITES_AFTER: ForgetSitesAfter = 90;

export function isForgetSitesAfter(value: unknown): value is ForgetSitesAfter {
  return value === null || FORGET_SITES_CHOICES.some((days) => days === value);
}

/** O que a faxina fez no mês corrente, para as configurações. */
export type ForgottenSitesReport = { cleanedThisMonth: number };
