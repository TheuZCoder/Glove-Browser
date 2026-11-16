import type { Logger } from '../application/ports';

/**
 * Log do processo principal. Nunca registrar URLs navegadas nem dados de páginas
 * (spec/02-arquitetura.md §6); as mensagens descrevem a falha, não o que o usuário fazia.
 */
export const consoleLogger: Logger = {
  warn: (message, detail) => {
    if (detail === undefined) console.warn(message);
    else console.warn(message, detail);
  },
  error: (message, detail) => {
    if (detail === undefined) console.error(message);
    else console.error(message, detail);
  },
};
