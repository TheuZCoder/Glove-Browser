import { useEffect } from 'react';
import { t } from '../i18n';

/** O título da janela diz se ela é privada ou Tor, para o gerenciador de janelas do sistema. */
export function useWindowTitle(isPrivate: boolean, isTor: boolean): void {
  useEffect(() => {
    document.title = isTor
      ? t.app.torWindowTitle
      : isPrivate
        ? t.app.privateWindowTitle
        : t.app.name;
  }, [isPrivate, isTor]);
}
