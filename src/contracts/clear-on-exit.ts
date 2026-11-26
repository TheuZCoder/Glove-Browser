/**
 * "Limpar ao sair" (FEAT-046, D-20): ao fechar o Glove, os cookies, os dados dos sites e o cache
 * da sessão normal são apagados, menos os dos sites em `keepSites`, que mantêm o login.
 */
export type ClearOnExitSettings = {
  enabled: boolean;
  /** Sites (domínio registrável, como `exemplo.com`) cujos dados ficam. Ordem alfabética. */
  keepSites: readonly string[];
};

export const CLEAR_ON_EXIT_OFF: ClearOnExitSettings = { enabled: false, keepSites: [] };

/** Quantos sites podem ficar de fora da limpeza. */
export const MAX_KEEP_SITES = 100;

/** Maior texto aceito para um site: um endereço inteiro colado. */
export const MAX_KEEP_SITE_INPUT_LENGTH = 2048;
