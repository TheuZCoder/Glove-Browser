import type { App } from 'electron';

/**
 * Avisa quando nenhuma janela do Glove está em foco (o usuário foi para um jogo ou outro
 * programa) e quando uma volta a ter (FEAT-150). Trocar entre janelas do Glove não conta: a
 * outra janela pega o foco antes de a conferência rodar.
 */
export function watchAppFocus(
  app: Pick<App, 'on'>,
  hasFocusedWindow: () => boolean,
  onChange: (away: boolean) => void,
): void {
  let away = false;
  const set = (next: boolean) => {
    if (next === away) return;
    away = next;
    onChange(away);
  };
  app.on('browser-window-blur', () => {
    setImmediate(() => {
      if (!hasFocusedWindow()) set(true);
    });
  });
  app.on('browser-window-focus', () => {
    set(false);
  });
}
