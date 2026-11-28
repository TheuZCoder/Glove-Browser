import { useEffect } from 'react';

type EscapeOptions = {
  /** Shift+Esc é o atalho do gerenciador de tarefas; ele não fecha a própria página. */
  ignoreShift?: boolean;
};

/** Chama `onEscape` quando o usuário aperta Esc enquanto o componente está na tela. */
export function useEscape(onEscape: () => void, { ignoreShift = false }: EscapeOptions = {}) {
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !(ignoreShift && event.shiftKey)) onEscape();
    };
    window.addEventListener('keydown', listener);
    return () => {
      window.removeEventListener('keydown', listener);
    };
  }, [onEscape, ignoreShift]);
}
