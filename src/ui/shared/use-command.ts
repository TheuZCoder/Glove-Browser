import { useCallback } from 'react';
import type { GloveError, Result } from '../../contracts/result';

/** A resposta do principal não chegou: a ponte IPC falhou, não o pedido. */
export const COMMUNICATION_ERROR: GloveError = {
  code: 'INTERNAL',
  message: 'Falha de comunicação com o processo principal.',
};

/**
 * Espera a resposta do principal e devolve o valor. Em erro, avisa `onError` e devolve `null`:
 * a UI nunca lança exceção por causa de uma resposta do principal.
 */
export async function callGlove<T>(
  request: Promise<Result<T>>,
  onError: (error: GloveError) => void,
): Promise<T | null> {
  try {
    const result = await request;
    if (result.ok) return result.value;
    onError(result.error);
  } catch {
    onError(COMMUNICATION_ERROR);
  }
  return null;
}

/** `callGlove` com o `onError` do componente: para quando a UI precisa do valor de volta. */
export function useGloveCall(onError: (error: GloveError) => void) {
  return useCallback(
    <T>(request: Promise<Result<T>>): Promise<T | null> => callGlove(request, onError),
    [onError],
  );
}

/** Executa um comando do processo principal sem esperar o valor; só a falha importa. */
export function useCommand(onError: (error: GloveError) => void) {
  return useCallback(
    (command: Promise<Result<unknown>>): void => {
      void callGlove(command, onError);
    },
    [onError],
  );
}
