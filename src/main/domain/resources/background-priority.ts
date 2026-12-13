import type { ResourceProfile } from '../../../contracts/settings';

/**
 * Prioridade baixa com o Glove fora da frente (FEAT-150, RF-RES-24): com um jogo ou outro
 * programa na frente, as páginas passam para "abaixo do normal" no sistema, e o programa da
 * frente ganha a CPU primeiro quando os dois disputam. Regras puras: quem chama lê os
 * processos e aplica.
 */

/** Um processo do Glove, como o `app.getAppMetrics()` do Electron informa. */
export type PriorityProcess = { pid: number; type: string };

/** Só os processos de página (`Tab`); o principal, a GPU e o áudio ficam como estão. */
const PAGE_PROCESS_TYPE = 'Tab';

/** No perfil Desempenho, o usuário pediu o Glove sem freios. */
export function yieldsCpuWhenAway(profile: ResourceProfile): boolean {
  return profile !== 'performance';
}

/**
 * Processos de página que devem ficar com prioridade baixa. `keepNormal` são os que tocam som
 * ou estão numa chamada: com o processador disputado, a voz e a música picotariam. Abas do
 * mesmo site dividem o processo (FEAT-064), então uma aba com som mantém o processo todo.
 */
export function processesToLower(
  processes: readonly PriorityProcess[],
  keepNormal: ReadonlySet<number>,
): number[] {
  return processes
    .filter(({ pid, type }) => type === PAGE_PROCESS_TYPE && !keepNormal.has(pid))
    .map(({ pid }) => pid);
}
