import { describe, expect, it } from 'vitest';
import { MAX_ARTICLE_BLOCKS, MAX_FOSSIL_TEXT_LENGTH } from '../../../contracts/fossil';
import { articleText, cleanArticle, isReadableArticle } from './article';

describe('cleanArticle', () => {
  it('fica só com blocos válidos, sem vazios nem repetidos em seguida', () => {
    expect(
      cleanArticle([
        { kind: 'heading', text: '  Título  ' },
        { kind: 'paragraph', text: 'um\n  dois' },
        { kind: 'paragraph', text: 'um dois' },
        { kind: 'paragraph', text: '   ' },
        { kind: 'script', text: 'alert(1)' },
        { kind: 'paragraph', text: 7 },
        null,
        'texto solto',
      ]),
    ).toEqual([
      { kind: 'heading', text: 'Título' },
      { kind: 'paragraph', text: 'um dois' },
    ]);
  });

  it('o código mantém as quebras de linha', () => {
    expect(cleanArticle([{ kind: 'code', text: 'a\n  b\n' }])).toEqual([
      { kind: 'code', text: 'a\n  b' },
    ]);
  });

  it('qualquer coisa que não é lista vira artigo vazio', () => {
    expect(cleanArticle('<p>oi</p>')).toEqual([]);
    expect(cleanArticle(undefined)).toEqual([]);
  });

  it('respeita o limite de texto e de blocos', () => {
    const long = cleanArticle([
      { kind: 'paragraph', text: 'a'.repeat(MAX_FOSSIL_TEXT_LENGTH - 10) },
      { kind: 'paragraph', text: 'b'.repeat(50) },
      { kind: 'paragraph', text: 'c' },
    ]);
    expect(articleText(long).replace(/\n/g, '').length).toBe(MAX_FOSSIL_TEXT_LENGTH);
    expect(long).toHaveLength(2);

    const many = cleanArticle(
      Array.from({ length: MAX_ARTICLE_BLOCKS + 5 }, (_, index) => ({
        kind: 'item',
        text: String(index),
      })),
    );
    expect(many).toHaveLength(MAX_ARTICLE_BLOCKS);
  });
});

describe('isReadableArticle', () => {
  it('pede texto corrido bastante, não só títulos', () => {
    expect(isReadableArticle([{ kind: 'heading', text: 'x'.repeat(500) }])).toBe(false);
    expect(isReadableArticle([{ kind: 'paragraph', text: 'x'.repeat(250) }])).toBe(true);
  });
});
