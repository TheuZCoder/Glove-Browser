import type { ClearDataPeriod } from '../../../contracts/clear-data';
import { siteOf } from '../blocker/site';

const HOUR = 60 * 60 * 1000;

const PERIOD_MS: Record<Exclude<ClearDataPeriod, 'all'>, number> = {
  hour: HOUR,
  day: 24 * HOUR,
  week: 7 * 24 * HOUR,
  month: 28 * 24 * HOUR,
};

/** Desde quando apagar o histórico; `null` é desde sempre. */
export function clearSince(period: ClearDataPeriod, now: number): number | null {
  return period === 'all' ? null : now - PERIOD_MS[period];
}

/**
 * Site que o usuário digitou: aceita `exemplo.com`, `www.exemplo.com` ou um endereço inteiro.
 * Vazio é "todos os sites" (`null`); algo que não é site devolve `undefined`.
 */
export function clearSiteOf(text: string | null): string | null | undefined {
  const trimmed = (text ?? '').trim().toLowerCase();
  if (!trimmed) return null;
  const address = /^[a-z][a-z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    // `URL` recusa espaços e afins antes de o site ser calculado.
    new URL(address);
  } catch {
    return undefined;
  }
  return siteOf(address) ?? undefined;
}
