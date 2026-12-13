import { ipcRenderer, webFrame } from 'electron';
import { VIRTUAL_GAMEPAD_CHANNELS } from '../../contracts/virtual-gamepad';

/**
 * Controle virtual (FEAT-152): pergunta ao Glove se este site tem o controle ligado. Quase
 * sempre a resposta é `null` e nada é montado: nem script na página, nem ouvinte. Nos sites
 * ligados, o Glove manda o script pronto, que entra no mundo da página antes dos scripts dela,
 * como os scriptlets (BUG-004).
 */
export function startVirtualGamepad(): void {
  const script: unknown = ipcRenderer.sendSync(VIRTUAL_GAMEPAD_CHANNELS.start);
  if (typeof script !== 'string') return;
  webFrame.executeJavaScript(script).catch(() => undefined);
}
