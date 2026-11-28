/**
 * Corretor ortográfico (FEAT-099, RF-NAV-22). Só onde o Electron usa o corretor do próprio
 * sistema: no Windows e no macOS. No Linux, o Chromium baixaria dicionários de um servidor do
 * Google (RF-PRV-08), então a opção nem existe lá.
 */

const PLATFORMS_WITH_SYSTEM_SPELLCHECKER: readonly string[] = ['win32', 'darwin'];

/**
 * Para onde o Chromium pediria um dicionário que o sistema não tem: uma porta fechada da própria
 * máquina. Nada sai do computador, nem um pedido de DNS.
 */
export const NO_DICTIONARY_DOWNLOADS_URL = 'http://127.0.0.1:9/';

export function spellcheckAvailable(platform: string): boolean {
  return PLATFORMS_WITH_SYSTEM_SPELLCHECKER.includes(platform);
}

/**
 * Os idiomas do sistema que o corretor conhece, na ordem de preferência do usuário. Sem o
 * idioma exato (`pt-BR`), vale outro da mesma língua (`pt-PT`).
 */
export function spellcheckLanguages(
  preferred: readonly string[],
  available: readonly string[],
): string[] {
  const chosen: string[] = [];
  const add = (language: string | undefined) => {
    if (language !== undefined && !chosen.includes(language)) chosen.push(language);
  };
  for (const language of preferred) {
    const exact = available.find((entry) => entry.toLowerCase() === language.toLowerCase());
    const base = language.split('-')[0]?.toLowerCase();
    add(exact ?? available.find((entry) => entry.split('-')[0]?.toLowerCase() === base));
  }
  return chosen;
}
