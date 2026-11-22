/** Período de "Limpar dados de navegação" (FEAT-023). `all` apaga tudo. */
export const CLEAR_DATA_PERIODS = ['hour', 'day', 'week', 'month', 'all'] as const;
export type ClearDataPeriod = (typeof CLEAR_DATA_PERIODS)[number];

/** Maior texto aceito no campo do site: um endereço inteiro colado. */
export const MAX_CLEAR_SITE_LENGTH = 2048;

/** O que apagar. `site` vazio ou `null` vale para todos os sites. */
export type ClearDataInput = {
  period: ClearDataPeriod;
  site: string | null;
  history: boolean;
  /** Cookies e dados guardados pelos sites (localStorage, IndexedDB, service workers). */
  siteData: boolean;
  cache: boolean;
  permissions: boolean;
};
