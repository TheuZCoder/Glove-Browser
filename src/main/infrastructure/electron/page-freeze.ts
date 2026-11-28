import type { WebContents } from 'electron';

/** Versão do protocolo de depuração do Chromium que o Electron aceita. */
const PROTOCOL_VERSION = '1.3';

/**
 * Congela ou descongela a página pelo ciclo de vida do Chromium (FEAT-095), o mesmo das abas
 * congeladas do Chrome: scripts, temporizadores e workers param, a memória fica. O depurador só
 * fica ligado durante o pedido; solto, a página continua no estado pedido. `false` se não deu
 * (página fechada, depurador já em uso).
 */
export async function setPageFrozen(contents: WebContents, frozen: boolean): Promise<boolean> {
  if (contents.isDestroyed()) return false;
  const debug = contents.debugger;
  if (debug.isAttached()) return false;
  try {
    debug.attach(PROTOCOL_VERSION);
  } catch {
    return false;
  }
  try {
    await debug.sendCommand('Page.setWebLifecycleState', { state: frozen ? 'frozen' : 'active' });
    return true;
  } catch {
    return false;
  } finally {
    if (!contents.isDestroyed() && debug.isAttached()) debug.detach();
  }
}
