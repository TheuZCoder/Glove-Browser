import { describe, expect, it } from 'vitest';
import type { AddressSuggestion } from '../../../contracts/suggestions';
import { completedText, shouldComplete } from './inline-completion';

const page = (completion?: string): AddressSuggestion => ({
  url: 'https://github.com/glove',
  title: 'GitHub',
  source: 'history',
  ...(completion ? { completion } : {}),
});

describe('completedText (FEAT-154)', () => {
  it('mantém a caixa do que foi digitado e completa o resto do domínio', () => {
    expect(completedText('Git', [page('github.com')])).toBe('Github.com');
  });

  it('usa a primeira sugestão marcada, depois de outras sem marca', () => {
    expect(completedText('gi', [page(), page('gitlab.com')])).toBe('gitlab.com');
  });

  it('não completa sem marca, com texto igual ao domínio ou com resposta de outro texto', () => {
    expect(completedText('git', [page()])).toBeNull();
    expect(completedText('github.com', [page('github.com')])).toBeNull();
    expect(completedText('gl', [page('github.com')])).toBeNull();
  });

  it('o atalho de busca nunca completa', () => {
    const shortcut: AddressSuggestion = {
      url: 'https://pt.wikipedia.org/w/index.php?search=gato',
      title: 'gato',
      source: 'shortcut',
      name: 'Wikipédia',
    };
    expect(completedText('w', [shortcut])).toBeNull();
  });
});

describe('shouldComplete', () => {
  it('só completa uma letra digitada', () => {
    expect(shouldComplete('insertText')).toBe(true);
    for (const type of [
      'deleteContentBackward',
      'deleteContentForward',
      'insertFromPaste',
      'insertCompositionText',
      'historyUndo',
      undefined,
    ]) {
      expect(shouldComplete(type)).toBe(false);
    }
  });
});
