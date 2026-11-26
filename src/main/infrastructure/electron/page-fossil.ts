import type { WebContents } from 'electron';
import { MAX_FOSSIL_TEXT_LENGTH, type TabFossil } from '../../../contracts/fossil';

/** Mundo isolado só para ler o texto: os scripts da página não alcançam este código. */
const FOSSIL_WORLD_ID = 1052;
/** Uma página travada não pode segurar a suspensão. */
const FOSSIL_TIMEOUT_MS = 1_500;

const READ_TEXT = `(() => {
  const body = document.body;
  return body ? body.innerText.slice(0, ${String(MAX_FOSSIL_TEXT_LENGTH)}) : '';
})()`;

function readText(contents: WebContents): Promise<string> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve('');
    }, FOSSIL_TIMEOUT_MS);
    contents.executeJavaScriptInIsolatedWorld(FOSSIL_WORLD_ID, [{ code: READ_TEXT }]).then(
      (text: unknown) => {
        clearTimeout(timer);
        resolve(typeof text === 'string' ? text.slice(0, MAX_FOSSIL_TEXT_LENGTH) : '');
      },
      () => {
        clearTimeout(timer);
        resolve('');
      },
    );
  });
}

/**
 * Título e texto da página antes de suspender a aba (FEAT-052). Sem texto, não há cópia e a
 * aba volta a recarregar ao ser aberta, como antes.
 */
export async function capturePageFossil(contents: WebContents): Promise<TabFossil | null> {
  if (contents.isDestroyed()) return null;
  const text = await readText(contents);
  if (text.trim() === '' || contents.isDestroyed()) return null;
  return { title: contents.getTitle(), text };
}
