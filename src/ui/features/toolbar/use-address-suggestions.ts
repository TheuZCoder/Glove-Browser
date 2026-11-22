import { useEffect, useState } from 'react';
import type { AddressSuggestion } from '../../../contracts/suggestions';

/** Espera depois da última tecla: uma consulta por pausa na digitação, não por letra. */
const SUGGESTION_DELAY_MS = 120;
const NONE: AddressSuggestion[] = [];

/**
 * Sugestões para o texto que o usuário está digitando (FEAT-021). `text` nulo quando a barra
 * não está sendo editada: aí nada é consultado e a lista some.
 */
export function useAddressSuggestions(text: string | null): AddressSuggestion[] {
  const [result, setResult] = useState<{ text: string; items: AddressSuggestion[] } | null>(null);

  useEffect(() => {
    const query = text?.trim() ?? '';
    if (!query) return;
    let active = true;
    const timer = setTimeout(() => {
      window.glove.suggestions
        .query(query)
        .then((response) => {
          if (active) setResult({ text: query, items: response.ok ? response.value : NONE });
        })
        // Sem sugestão não é erro para o usuário: a barra continua funcionando.
        .catch(() => undefined);
    }, SUGGESTION_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [text]);

  const query = text?.trim() ?? '';
  // Enquanto a resposta do texto atual não chega, mostra a do texto anterior (sem piscar).
  return query && result ? result.items : NONE;
}
