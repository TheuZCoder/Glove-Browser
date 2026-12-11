import { constants, setPriority } from 'node:os';

/**
 * Só o Windows deixa um programa devolver a prioridade normal a um processo que ele baixou. No
 * Linux e no macOS, voltar de "nice 10" para 0 pede privilégio de administrador: o processo
 * ficaria lento para sempre (FEAT-150).
 */
export const canRestoreProcessPriority = process.platform === 'win32';

/**
 * Põe um processo de página em "abaixo do normal" ou de volta ao normal. Um processo que fechou
 * entre a leitura e a chamada (aba fechada) é o único erro esperado e não muda nada: não há o
 * que baixar nem devolver.
 */
export function setProcessLowered(pid: number, lowered: boolean): void {
  const { PRIORITY_BELOW_NORMAL, PRIORITY_NORMAL } = constants.priority;
  try {
    setPriority(pid, lowered ? PRIORITY_BELOW_NORMAL : PRIORITY_NORMAL);
  } catch {
    // Processo já fechado: ver acima.
  }
}
