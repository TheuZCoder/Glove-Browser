import { useEffect, useState } from 'react';
import { isGamepadInput, type GamepadControl } from '../../../contracts/virtual-gamepad';

/**
 * Troca de tecla do controle virtual (FEAT-152): depois de "Trocar", a próxima tecla ou botão
 * do mouse vai para o controle. Esc cancela. Os ouvintes ficam na captura da janela e param o
 * evento, para Esc não fechar as configurações e a tecla não fazer outra coisa.
 */
export function useInputCapture(onCapture: (control: GamepadControl, input: string) => void) {
  const [waiting, setWaiting] = useState<GamepadControl | null>(null);

  useEffect(() => {
    if (waiting === null) return;
    const take = (event: Event, input: string) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      setWaiting(null);
      if (isGamepadInput(input)) onCapture(waiting, input);
    };
    const onKey = (event: KeyboardEvent) => {
      take(event, event.code);
    };
    const onMouse = (event: MouseEvent) => {
      take(event, `Mouse${String(event.button)}`);
    };
    const onMenu = (event: MouseEvent) => {
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMouse, true);
    window.addEventListener('contextmenu', onMenu, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouse, true);
      window.removeEventListener('contextmenu', onMenu, true);
    };
  }, [waiting, onCapture]);

  return { waiting, start: setWaiting };
}
