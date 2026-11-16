import type { GloveErrorCode } from '../../contracts/result';

/**
 * Falha prevista de uma regra ou caso de uso. O roteador IPC a converte em `Result` com o mesmo
 * código; qualquer outro erro vira `INTERNAL` e é registrado no log.
 */
export class GloveFailure extends Error {
  constructor(
    readonly code: GloveErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'GloveFailure';
  }
}
