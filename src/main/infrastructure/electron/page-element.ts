import { dialog, type BrowserWindow, type WebContents } from 'electron';
import { MAX_SELECTOR_DEPTH, type ElementStep } from '../../domain/hide-element/hide-element';

/** Mundo isolado só para ler o elemento clicado; os scripts da página não alcançam este código. */
const ELEMENT_WORLD_ID = 1094;
const ELEMENT_TIMEOUT_MS = 2_000;
const MAX_CLASSES_READ = 8;

/** Lê o elemento no ponto e os pais dele; só tag, id, classes e posição saem da página. */
const readPath = (x: number, y: number) => `(() => {
  const path = [];
  let element = document.elementFromPoint(${String(x)}, ${String(y)});
  while (element && path.length < ${String(MAX_SELECTOR_DEPTH + 1)}) {
    const tag = element.tagName.toLowerCase();
    let nth = 1;
    for (let sibling = element.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.tagName === element.tagName) nth++;
    }
    path.push({ tag, id: element.id || '', classes: Array.from(element.classList).slice(0, ${String(MAX_CLASSES_READ)}), nthOfType: nth });
    if (tag === 'body') break;
    element = element.parentElement;
  }
  return path;
})()`;

function isStep(value: unknown): value is ElementStep {
  if (typeof value !== 'object' || value === null) return false;
  const step = value as Record<string, unknown>;
  return (
    typeof step.tag === 'string' &&
    typeof step.id === 'string' &&
    Array.isArray(step.classes) &&
    step.classes.every((name) => typeof name === 'string') &&
    typeof step.nthOfType === 'number'
  );
}

/**
 * O caminho do elemento no ponto clicado (FEAT-094). `x` e `y` vêm do menu em pixels da tela;
 * a página mede com o zoom dela.
 */
export function elementPathAt(contents: WebContents, x: number, y: number): Promise<ElementStep[]> {
  if (contents.isDestroyed()) return Promise.resolve([]);
  const zoom = contents.getZoomFactor() || 1;
  const code = readPath(Math.round(x / zoom), Math.round(y / zoom));
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve([]);
    }, ELEMENT_TIMEOUT_MS);
    contents.executeJavaScriptInIsolatedWorld(ELEMENT_WORLD_ID, [{ code }]).then(
      (path: unknown) => {
        clearTimeout(timer);
        resolve(Array.isArray(path) ? path.filter(isStep) : []);
      },
      () => {
        clearTimeout(timer);
        resolve([]);
      },
    );
  });
}

/** Pergunta antes de gravar a regra, mostrando-a como vai ficar na lista pessoal. */
export async function confirmHideRule(window: BrowserWindow, rule: string): Promise<boolean> {
  if (window.isDestroyed()) return false;
  const { response } = await dialog.showMessageBox(window, {
    type: 'question',
    buttons: ['Esconder', 'Cancelar'],
    defaultId: 0,
    cancelId: 1,
    message: 'Esconder este elemento sempre que abrir este site?',
    detail: `A regra vai para as suas regras pessoais, em Configurações > Bloqueio:\n\n${rule}`,
  });
  return response === 0;
}
