import { ipcRenderer } from 'electron';
import { MINI_PLAYER_CHANNEL } from '../../contracts/mini-player';

/**
 * Modo mini (FEAT-125): avisa o Glove quando um vídeo desta página entra ou sai da janelinha
 * flutuante por conta própria (botão do site ou "voltar para a aba"). O Glove confere o resto.
 */
export function watchMiniPlayer(): void {
  const changed = () => {
    ipcRenderer.send(MINI_PLAYER_CHANNEL);
  };
  window.addEventListener('enterpictureinpicture', changed, true);
  window.addEventListener('leavepictureinpicture', changed, true);
}
