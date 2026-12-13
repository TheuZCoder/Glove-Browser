import { useCallback, type KeyboardEvent, type MouseEvent } from 'react';
import type { GloveError } from '../../contracts/result';
import { useCommand } from './use-command';

/** Só o que a decisão lê do clique, para testar sem montar um evento do React. */
type ClickLike = Pick<MouseEvent, 'button' | 'ctrlKey' | 'metaKey'>;

/** Botão do meio do mouse (a rodinha), na numeração de `MouseEvent.button`. */
const MIDDLE_BUTTON = 1;

/**
 * Ctrl+clique (Cmd no macOS) ou clique do meio: abrir em nova aba, como num link de página
 * (FEAT-153).
 */
export function wantsNewTab(click: ClickLike): boolean {
  return click.button === MIDDLE_BUTTON || click.ctrlKey || click.metaKey;
}

/**
 * Os tratadores de clique de uma entrada que abre um endereço (favorito, histórico, site da nova
 * guia): o clique normal chama `open`; Ctrl+clique, clique do meio e Ctrl+Enter no botão focado
 * chamam `openInNewTab`. O Chromium não passa o Ctrl do Enter para o clique que ele simula, então
 * o teclado é lido à parte.
 */
export function linkClickHandlers(open: () => void, openInNewTab: () => void) {
  return {
    onClick: (event: MouseEvent) => {
      if (wantsNewTab(event)) openInNewTab();
      else open();
    },
    onAuxClick: (event: MouseEvent) => {
      if (event.button !== MIDDLE_BUTTON) return;
      event.preventDefault();
      openInNewTab();
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      openInNewTab();
    },
    // Sem isto, o botão do meio liga a rolagem automática do Chromium em vez de só clicar.
    onMouseDown: (event: MouseEvent) => {
      if (event.button === MIDDLE_BUTTON) event.preventDefault();
    },
  };
}

/**
 * Abre o endereço numa aba nova sem sair de onde se está. Falha (limite de abas) vai a `onError`,
 * que mostra o aviso como os outros comandos da página.
 */
export function useOpenInNewTab(onError: (error: GloveError) => void) {
  const command = useCommand(onError);
  return useCallback(
    (url: string): void => {
      command(window.glove.tabs.openInBackground(url));
    },
    [command],
  );
}
