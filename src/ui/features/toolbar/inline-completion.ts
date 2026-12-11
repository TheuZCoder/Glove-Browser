import type { AddressSuggestion } from '../../../contracts/suggestions';

function firstCompletion(suggestions: readonly AddressSuggestion[]): string | undefined {
  for (const suggestion of suggestions) {
    if (suggestion.source !== 'shortcut' && suggestion.completion) return suggestion.completion;
  }
  return undefined;
}

/**
 * O texto que a barra mostra completado (FEAT-154): o que a pessoa digitou, na caixa dela, mais
 * o resto do domínio que o principal achou. `null` quando a sugestão não continua o texto atual,
 * como a resposta atrasada de um texto que já mudou.
 */
export function completedText(
  typed: string,
  suggestions: readonly AddressSuggestion[],
): string | null {
  const domain = firstCompletion(suggestions);
  if (!domain || domain.length <= typed.length) return null;
  if (!domain.toLocaleLowerCase().startsWith(typed.toLocaleLowerCase())) return null;
  return typed + domain.slice(typed.length);
}

/**
 * Só completa quando a pessoa acabou de digitar uma letra a mais. Apagar, colar, o editor de
 * idiomas (IME) no meio de uma palavra e desfazer não completam: completar ali brigaria com ela.
 */
export function shouldComplete(inputType: string | undefined): boolean {
  return inputType === 'insertText';
}
