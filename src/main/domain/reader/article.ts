import {
  MAX_ARTICLE_BLOCKS,
  MAX_FOSSIL_TEXT_LENGTH,
  type ArticleBlock,
} from '../../../contracts/fossil';

const KINDS: ReadonlySet<string> = new Set(['heading', 'paragraph', 'quote', 'item', 'code']);

function isBlock(value: unknown): value is ArticleBlock {
  if (typeof value !== 'object' || value === null) return false;
  const { kind, text } = value as Record<string, unknown>;
  return typeof kind === 'string' && KINDS.has(kind) && typeof text === 'string';
}

/** Texto do bloco numa forma só: espaços juntos, sem pontas; o código mantém as linhas. */
function normalized(block: ArticleBlock): string {
  if (block.kind === 'code') return block.text.replace(/\s+$/, '');
  return block.text.replace(/\s+/g, ' ').trim();
}

/**
 * Limpa o que o script da página devolveu (FEAT-086): só blocos válidos, sem vazios nem
 * repetidos em seguida, dentro dos limites de blocos e de texto. O resultado vem da página,
 * então nada nele é confiável antes daqui.
 */
export function cleanArticle(raw: unknown): ArticleBlock[] {
  if (!Array.isArray(raw)) return [];
  const blocks: ArticleBlock[] = [];
  let length = 0;
  for (const value of raw) {
    if (!isBlock(value)) continue;
    const text = normalized(value);
    if (text === '' || text === blocks.at(-1)?.text) continue;
    const room = MAX_FOSSIL_TEXT_LENGTH - length;
    if (room <= 0 || blocks.length >= MAX_ARTICLE_BLOCKS) break;
    blocks.push({ kind: value.kind, text: text.slice(0, room) });
    length += Math.min(text.length, room);
  }
  return blocks;
}

/** Um artigo de verdade tem ao menos este tanto de texto em parágrafos. */
const MIN_ARTICLE_TEXT = 200;

/** Há texto bastante para valer o modo leitura; senão a página fica como está. */
export function isReadableArticle(blocks: readonly ArticleBlock[]): boolean {
  const prose = blocks
    .filter(({ kind }) => kind === 'paragraph' || kind === 'quote' || kind === 'item')
    .reduce((total, { text }) => total + text.length, 0);
  return prose >= MIN_ARTICLE_TEXT;
}

/** O artigo como texto corrido, para o que já lê a cópia como texto (busca, leitor de tela). */
export function articleText(blocks: readonly ArticleBlock[]): string {
  return blocks.map(({ text }) => text).join('\n\n');
}
