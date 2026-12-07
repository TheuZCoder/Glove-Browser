import { useLayoutEffect, useRef } from 'react';

/** Marca o controle que recebe o foco quando a linha dele (ou a anterior) sai da lista. */
const ROW_FOCUS = 'data-row-focus';
/** Marca o aviso de lista vazia, que recebe o foco quando a última linha sai. */
const EMPTY_FOCUS = 'data-empty-focus';

/**
 * Para onde vai o foco depois de uma linha sair: o mesmo controle da linha que tomou o lugar
 * dela, ou o da última linha se a que saiu era a última; `null` quando a lista ficou vazia.
 */
export function focusIndexAfterRemoval(precedingCount: number, remaining: number): number | null {
  if (remaining <= 0) return null;
  return Math.min(Math.max(precedingCount, 0), remaining - 1);
}

type Pending = { kind: string; precedingCount: number };

/**
 * Foco do teclado depois de apagar ou abrir uma linha que sai da lista (FEAT-134, WCAG 2.4.3).
 * Sem isto, o botão apertado some e o foco cai no começo da página: quem usa teclado ou leitor
 * de tela perde o lugar e precisa percorrer tudo de novo.
 *
 * `mark` guarda, antes da ação, quantos controles do mesmo tipo (`data-row-focus`) vêm antes do
 * apertado. Quando `rows` muda, se o foco se perdeu, ele vai para o controle que ocupa o mesmo
 * lugar, ou para o aviso de lista vazia. Só reage a uma mudança da lista; nada fica rodando.
 */
export function useFocusAfterRemoval<T extends HTMLElement>(rows: unknown) {
  const containerRef = useRef<T>(null);
  const pending = useRef<Pending | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const last = pending.current;
    if (!container || !last) return;
    pending.current = null;
    if (!focusWasLost()) return;
    const controls = controlsOf(container, last.kind);
    const index = focusIndexAfterRemoval(last.precedingCount, controls.length);
    const target = index === null ? emptyNotice(container) : controls[index];
    target?.focus();
  }, [rows]);

  /** Chamar no clique, antes da ação que tira a linha da lista. */
  const mark = (pressed: HTMLElement, kind = pressed.getAttribute(ROW_FOCUS) ?? 'remove') => {
    const container = containerRef.current;
    if (!container) return;
    const precedingCount = controlsOf(container, kind).filter(
      (control) =>
        control !== pressed &&
        (control.compareDocumentPosition(pressed) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    ).length;
    pending.current = { kind, precedingCount };
  };

  return { containerRef, mark };
}

function controlsOf(container: HTMLElement, kind: string): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(`[${ROW_FOCUS}="${kind}"]`)];
}

function emptyNotice(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[${EMPTY_FOCUS}]`);
}

/**
 * O controle apertado saiu da página e o foco caiu no `body`. Se o usuário já foi para outro
 * lugar (o campo de busca, por exemplo), o foco fica onde ele pôs.
 */
export function focusWasLost(): boolean {
  const active = document.activeElement;
  return active === null || active === document.body;
}
