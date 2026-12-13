import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react';

/** Quanto segurar o botão para abrir a lista, como nos outros navegadores. */
export const HOLD_TO_OPEN_MS = 500;

type HistoryButtonProps = {
  title: string;
  label: string;
  disabled: boolean;
  /** Clique comum: volta ou avança uma página. */
  onClick: () => void;
  /** Clique direito, tecla de menu ou segurar o botão: a lista de páginas (FEAT-158). */
  onShowList: () => void;
  children: ReactNode;
};

/**
 * Botão Voltar ou Avançar (FEAT-158). Segurar abre a lista sem voltar nada: o clique que termina
 * o gesto é ignorado. O cronômetro só existe enquanto o botão está apertado.
 */
export function HistoryButton(props: HistoryButtonProps) {
  const { title, label, disabled, onClick, onShowList, children } = props;
  const timer = useRef<number | null>(null);
  const openedByHold = useRef(false);

  const cancelHold = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancelHold, []);

  const startHold = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    openedByHold.current = false;
    cancelHold();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      openedByHold.current = true;
      onShowList();
    }, HOLD_TO_OPEN_MS);
  };
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    // O Enter ou o Espaço (detail 0) sempre voltam; só o clique do mouse que soltou o gesto não.
    const endsHold = openedByHold.current && event.detail !== 0;
    openedByHold.current = false;
    if (!endsHold) onClick();
  };
  const showList = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    cancelHold();
    onShowList();
  };

  return (
    <button
      type="button"
      className="icon-button"
      title={title}
      aria-label={label}
      disabled={disabled}
      onClick={click}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onContextMenu={showList}
    >
      {children}
    </button>
  );
}
