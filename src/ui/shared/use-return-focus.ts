import { useLayoutEffect, useRef } from 'react';
import { focusWasLost } from './use-focus-after-removal';

/**
 * Devolve o foco do teclado ao botão que abriu um formulário ou uma confirmação na linha, quando
 * eles fecham (FEAT-140, WCAG 2.4.3). Sem isto, o campo ou o botão apertado some e o foco cai
 * no começo da página.
 *
 * Só age na passagem de aberto para fechado e só se o foco se perdeu (`body`): se o usuário já
 * pôs o foco em outro lugar, ele fica lá. Nada fica rodando entre uma mudança e outra.
 */
export function useReturnFocus<T extends HTMLElement>(isOpen: boolean) {
  const openerRef = useRef<T>(null);
  const wasOpen = useRef(isOpen);

  useLayoutEffect(() => {
    const closed = wasOpen.current && !isOpen;
    wasOpen.current = isOpen;
    if (closed && focusWasLost()) openerRef.current?.focus();
  }, [isOpen]);

  return openerRef;
}
