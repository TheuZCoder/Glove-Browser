import type { WebContents } from 'electron';

/**
 * Páginas que prenderam o mouse desde que abriram (FEAT-159). O Chromium não avisa quando o
 * mouse é solto, então a marca vale até a aba ir para outra página; ela só pesa somada a "aba da
 * frente da janela com o foco". `WeakSet`: a aba fechada sai sozinha.
 */
const pagesThatLockedThePointer = new WeakSet<WebContents>();

/** O portão de permissões liberou `pointerLock` para esta aba (FEAT-149). */
export function markPointerLockUsed(contents: WebContents): void {
  if (pagesThatLockedThePointer.has(contents)) return;
  pagesThatLockedThePointer.add(contents);
  const forget = (details: { isMainFrame: boolean; isSameDocument: boolean }) => {
    if (!details.isMainFrame || details.isSameDocument) return;
    pagesThatLockedThePointer.delete(contents);
    contents.off('did-start-navigation', forget);
  };
  contents.on('did-start-navigation', forget);
}

export function hasUsedPointerLock(contents: WebContents): boolean {
  return pagesThatLockedThePointer.has(contents);
}
