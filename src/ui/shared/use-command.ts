import { useCallback } from 'react';
import type { GloveError, Result } from '../../contracts/result';

/**
 * Executa um comando do processo principal e encaminha a falha para quem exibe erros.
 * A UI nunca lança exceção por causa de uma resposta do principal.
 */
export function useCommand(onError: (error: GloveError) => void) {
  return useCallback(
    (command: Promise<Result<unknown>>): void => {
      command
        .then((result) => {
          if (!result.ok) onError(result.error);
        })
        .catch(() => {
          onError({ code: 'INTERNAL', message: 'Falha de comunicação com o processo principal.' });
        });
    },
    [onError],
  );
}
