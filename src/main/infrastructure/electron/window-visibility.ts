import { powerMonitor, type BrowserWindow } from 'electron';

/**
 * Avisa quando ninguém pode ver a janela (FEAT-103): minimizada, escondida ou com a tela do
 * computador bloqueada. Só pelos eventos da janela e do sistema, sem consultar de tempos em
 * tempos. Para de ouvir o sistema quando a janela fecha.
 */
export function watchWindowVisibility(
  window: Pick<BrowserWindow, 'on' | 'isMinimized' | 'isVisible'>,
  onChange: (hidden: boolean) => void,
): void {
  let locked = false;
  let hidden = false;
  const update = () => {
    const next = locked || window.isMinimized() || !window.isVisible();
    if (next === hidden) return;
    hidden = next;
    onChange(hidden);
  };
  const lock = () => {
    locked = true;
    update();
  };
  const unlock = () => {
    locked = false;
    update();
  };
  window.on('minimize', update);
  window.on('restore', update);
  window.on('hide', update);
  window.on('show', update);
  powerMonitor.on('lock-screen', lock);
  powerMonitor.on('unlock-screen', unlock);
  window.on('closed', () => {
    powerMonitor.off('lock-screen', lock);
    powerMonitor.off('unlock-screen', unlock);
  });
}
