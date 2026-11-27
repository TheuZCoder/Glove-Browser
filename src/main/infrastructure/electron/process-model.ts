import type { CommandLine } from 'electron';

/**
 * Abas do mesmo site dividem um processo (FEAT-064, RF-RES-11). Sem isto, o Chromium dá a cada
 * aba nova o seu processo, mesmo que outra aba já mostre o mesmo site: com 10 abas do mesmo
 * site, juntar custa 100 MB a menos (608 → 508 MB no benchmark de 2026-11-27).
 *
 * O isolamento não muda: sites diferentes continuam em processos separados (site isolation), e
 * cada sessão também (a janela privada e a do Tor nunca dividem processo com a normal). O preço
 * é que uma aba que trava ou cai leva junto as outras abas do mesmo site.
 *
 * Tem de rodar antes de `app.whenReady()`: o Chromium só lê a opção na inicialização.
 */
export function shareProcessPerSite(commandLine: Pick<CommandLine, 'appendSwitch'>): void {
  commandLine.appendSwitch('process-per-site');
}
