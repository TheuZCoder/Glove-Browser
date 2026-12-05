import { describe, expect, it } from 'vitest';
import { withLookalikeWarning } from './lookalike-warning';

describe('withLookalikeWarning (FEAT-100 §5.4)', () => {
  it('marca a página do histórico cujo domínio imita outro', () => {
    const entry = { id: 1, url: 'https://xn--80ak6aa92e.com/login', title: 'Apple', visitedAt: 0 };
    expect(withLookalikeWarning(entry)).toEqual({
      ...entry,
      lookalike: { shown: 'аррӏе.com', looksLike: 'apple.com' },
    });
  });

  it('marca o favorito com um "а" cirílico no meio do nome latino', () => {
    const node = {
      id: 2,
      parentId: null,
      kind: 'bookmark' as const,
      title: 'Apple',
      url: 'https://www.xn--pple-43d.com/',
    };
    expect(withLookalikeWarning(node).lookalike).toEqual({
      shown: 'www.аpple.com',
      looksLike: 'www.apple.com',
    });
  });

  it.each([
    'https://apple.com/',
    'https://xn--mnchen-3ya.de/',
    'https://xn--e1afmkfd.xn--p1ai/',
    'about:blank',
    'não é endereço',
  ])('devolve o mesmo objeto, sem aviso, para %s', (url) => {
    const entry = { id: 3, url, title: '', visitedAt: 0 };
    const marked = withLookalikeWarning(entry);
    expect(marked).toBe(entry);
    expect(marked).not.toHaveProperty('lookalike');
  });

  it('deixa a pasta (endereço nulo) como está', () => {
    const folder = { id: 4, parentId: null, kind: 'folder' as const, title: 'Pasta', url: null };
    expect(withLookalikeWarning(folder)).toBe(folder);
  });
});
