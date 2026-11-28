import type { WebContents } from 'electron';
import type { TabFossil } from '../../../contracts/fossil';
import { articleText, cleanArticle, isReadableArticle } from '../../domain/reader/article';

/** Mundo isolado só para ler o artigo: os scripts da página não alcançam este código. */
const READER_WORLD_ID = 1086;
/** Uma página travada não pode segurar o modo leitura. */
const READER_TIMEOUT_MS = 2_000;

/**
 * Acha o artigo e devolve os blocos de texto dele, na ordem (FEAT-086). A raiz é o maior
 * `<article>`, senão o `<main>`, senão o elemento com mais texto em `<p>`. Menus, barras
 * laterais, rodapés, formulários e o que está escondido ficam de fora.
 */
const READ_ARTICLE = `(() => {
  const SKIP = 'nav,aside,footer,form,button,figure,iframe,svg,noscript,template,[role=navigation],[role=complementary],[aria-hidden=true]';
  const textLength = (element) => (element.textContent || '').length;
  const biggest = (elements) =>
    elements.reduce((best, element) => (best && textLength(best) >= textLength(element) ? best : element), null);
  const byParagraphs = () => {
    const totals = new Map();
    for (const paragraph of document.querySelectorAll('p')) {
      const parent = paragraph.parentElement;
      if (parent) totals.set(parent, (totals.get(parent) || 0) + textLength(paragraph));
    }
    let best = null;
    for (const [element, total] of totals) if (!best || total > totals.get(best)) best = element;
    return best;
  };
  const root =
    biggest([...document.querySelectorAll('article')]) ||
    document.querySelector('main, [role=main]') ||
    byParagraphs() ||
    document.body;
  if (!root) return [];
  const kindOf = (element) => {
    const tag = element.tagName;
    if (/^H[1-6]$/.test(tag)) return 'heading';
    if (tag === 'P') return 'paragraph';
    if (tag === 'LI') return 'item';
    if (tag === 'BLOCKQUOTE') return 'quote';
    return 'code';
  };
  const skipped = (element) => {
    for (let node = element; node && node !== root; node = node.parentElement) {
      if (node.matches(SKIP)) return true;
    }
    return false;
  };
  const blocks = [];
  for (const element of root.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote,pre')) {
    if (blocks.length >= 2000) break;
    if (skipped(element) || element.getClientRects().length === 0) continue;
    const parent = element.parentElement;
    if (parent && parent !== root && root.contains(parent) && parent.closest('p,li,blockquote,pre') && root.contains(parent.closest('p,li,blockquote,pre'))) continue;
    const kind = kindOf(element);
    blocks.push({ kind, text: kind === 'code' ? element.textContent : element.innerText });
  }
  return blocks;
})()`;

function readBlocks(contents: WebContents): Promise<unknown> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve([]);
    }, READER_TIMEOUT_MS);
    contents.executeJavaScriptInIsolatedWorld(READER_WORLD_ID, [{ code: READ_ARTICLE }]).then(
      (blocks: unknown) => {
        clearTimeout(timer);
        resolve(blocks);
      },
      () => {
        clearTimeout(timer);
        resolve([]);
      },
    );
  });
}

/**
 * O artigo da página para o modo leitura (FEAT-086), ou `null` se a página não tem texto
 * bastante para isso (uma busca, um painel, um vídeo).
 */
export async function readPageArticle(contents: WebContents): Promise<TabFossil | null> {
  if (contents.isDestroyed()) return null;
  const article = cleanArticle(await readBlocks(contents));
  if (!isReadableArticle(article) || contents.isDestroyed()) return null;
  return { title: contents.getTitle(), text: articleText(article), article };
}
