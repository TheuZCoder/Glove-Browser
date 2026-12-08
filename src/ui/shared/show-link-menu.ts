import type { MouseEvent } from 'react';

/**
 * Troca o menu do Chromium (que a UI não tem) pelo menu nativo do link, montado no processo
 * principal (FEAT-141). A tecla de menu e Shift+F10 no botão focado também chegam aqui.
 */
export function showLinkMenu(event: MouseEvent, url: string): void {
  event.preventDefault();
  void window.glove.tabs.showLinkMenu(url);
}
