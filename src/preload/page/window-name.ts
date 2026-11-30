import { ipcRenderer } from 'electron';
import { WINDOW_NAME_CHANNELS } from '../../contracts/window-name';

/**
 * FEAT-114: apaga o `window.name` que veio de outro site, antes de qualquer script da página.
 * O nome é do quadro, não do mundo: apagar aqui, no mundo isolado, vale para a página também.
 */
export function forgetCrossSiteWindowName(): void {
  if (ipcRenderer.sendSync(WINDOW_NAME_CHANNELS.start) === true) window.name = '';
}
