import { useLayoutEffect, type RefObject } from 'react';

/**
 * Seleciona no campo o pedaço completado da barra (FEAT-154): a próxima letra escreve por cima e
 * Backspace apaga só ele. Antes da pintura, para o texto nunca aparecer sem a seleção.
 */
export function useCompletionSelection(
  inputRef: RefObject<HTMLInputElement | null>,
  completion: string | null,
  typedLength: number,
): void {
  useLayoutEffect(() => {
    const field = inputRef.current;
    if (completion === null || !field || document.activeElement !== field) return;
    field.setSelectionRange(typedLength, completion.length);
  }, [inputRef, completion, typedLength]);
}
