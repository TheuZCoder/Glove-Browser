import type { BrowserWindow } from 'electron';

/**
 * Avisa quando o usuário foi para outro programa (um jogo, por exemplo) e quando voltou para esta
 * janela (FEAT-125). Trocar entre janelas do próprio Glove não conta: a outra janela pega o foco
 * antes de a conferência rodar. A janelinha do modo mini não é uma janela do Glove, então
 * clicar nela conta como sair, o que não muda nada com o vídeo já flutuando.
 */
export function watchWindowFocus(
  window: Pick<BrowserWindow, 'on'>,
  appHasFocus: () => boolean,
  onChange: (away: boolean) => void,
): void {
  let away = false;
  const set = (next: boolean) => {
    if (next === away) return;
    away = next;
    onChange(away);
  };
  window.on('blur', () => {
    // O foco só chega à outra janela do Glove depois deste evento.
    setImmediate(() => {
      if (!appHasFocus()) set(true);
    });
  });
  window.on('focus', () => {
    set(false);
  });
}
