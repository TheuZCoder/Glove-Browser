import type { IpcHandlers } from '../ipc/router';

/**
 * Modo tela compartilhada (FEAT-061, RF-PRV-22). Vale em todas as janelas ao mesmo tempo e só
 * na memória: fechar o Glove desliga. Ligado, a barra não sugere nada e o histórico não
 * responde; a UI esconde o resto.
 */
export function createPresenting(publish: () => void) {
  let presenting = false;
  const toggle = () => {
    presenting = !presenting;
    publish();
  };
  return {
    isOn: () => presenting,
    toggle,
    /** Compartilhar a tela pelo Glove liga o modo (FEAT-160); quem desliga é o usuário. */
    turnOn: () => {
      if (presenting) return;
      presenting = true;
      publish();
    },
    handlers: (): Pick<IpcHandlers, 'browser:toggle-presenting'> => ({
      'browser:toggle-presenting': toggle,
    }),
  };
}
